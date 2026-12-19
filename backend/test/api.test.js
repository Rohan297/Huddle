import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import { io as connect } from "socket.io-client";

process.env.JWT_SECRET = "test-secret";

const { default: userRoutes } = await import("../src/routes/users.routes.js");
const { connectToSocket } = await import("../src/controllers/socketManager.js");
const { signToken } = await import("../src/middleware/auth.js");

let server, base;

before(async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/v1/users", userRoutes);
    server = createServer(app);
    connectToSocket(server, { origin: "*" });
    await new Promise((r) => server.listen(0, r));
    base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

const post = (path, body, headers = {}) =>
    fetch(`${base}/api/v1/users${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
    });

test("history routes need a token", async () => {
    const res = await fetch(`${base}/api/v1/users/get_all_activity`);
    assert.equal(res.status, 401);
    const res2 = await post("/add_to_activity", { meeting_code: "abc123" });
    assert.equal(res2.status, 401);
});

test("a forged token is rejected", async () => {
    const res = await fetch(`${base}/api/v1/users/get_all_activity`, {
        headers: { Authorization: "Bearer not.a.real.token" },
    });
    assert.equal(res.status, 401);
});

test("bad meeting codes are rejected before touching the database", async () => {
    const token = signToken({ username: "tester" });
    const res = await post("/add_to_activity", { meeting_code: "a b" }, { Authorization: `Bearer ${token}` });
    assert.equal(res.status, 400);
});

test("register validates input", async () => {
    assert.equal((await post("/register", {})).status, 400);
    assert.equal((await post("/register", { name: "A", username: "ab", password: "longenough1" })).status, 400);
    assert.equal((await post("/register", { name: "A", username: "valid_user", password: "short" })).status, 400);
});

test("login validates input", async () => {
    assert.equal((await post("/login", {})).status, 400);
    assert.equal((await post("/login", { username: "x", password: { $ne: "" } })).status, 400);
});

const once = (socket, event) => new Promise((r) => socket.once(event, (...args) => r(args)));

test("sockets: join, signal, chat and leave", async () => {
    const a = connect(base);
    const b = connect(base);
    await Promise.all([once(a, "connect"), once(b, "connect")]);

    a.emit("join-call", "room-1");
    const [aId, aList] = await once(a, "user-joined");
    assert.deepEqual(aList, [a.id]);

    b.emit("join-call", "room-1");
    const [, bList] = await once(a, "user-joined");
    assert.equal(bList.length, 2);

    // signalling goes through to someone in the same room
    const sig = once(b, "signal");
    a.emit("signal", b.id, "hello");
    assert.deepEqual(await sig, [a.id, "hello"]);

    // ...but not to someone in a different room
    const c = connect(base);
    await once(c, "connect");
    c.emit("join-call", "room-2");
    await once(c, "user-joined");
    let leaked = false;
    c.once("signal", () => (leaked = true));
    a.emit("signal", c.id, "nope");
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(leaked, false);

    const msg = once(b, "chat-message");
    a.emit("chat-message", "  hi there  ", "Ann");
    assert.deepEqual((await msg).slice(0, 2), ["hi there", "Ann"]);

    // a late joiner gets the chat history
    const d = connect(base);
    await once(d, "connect");
    const history = once(d, "chat-message");
    d.emit("join-call", "room-1");
    assert.equal((await history)[0], "hi there");

    const bId = b.id; // socket.io clears .id on disconnect
    const left = once(a, "user-left");
    b.disconnect();
    assert.equal((await left)[0], bId);

    [a, c, d].forEach((s) => s.disconnect());
});

test("sockets: bad room names are ignored", async () => {
    const a = connect(base);
    await once(a, "connect");
    let joined = false;
    a.once("user-joined", () => (joined = true));
    a.emit("join-call", "../../etc");
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(joined, false);
    a.disconnect();
});
