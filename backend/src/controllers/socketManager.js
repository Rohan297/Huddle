import { Server } from "socket.io";

const MAX_STORED_MESSAGES = 200;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_NAME_LENGTH = 40;
const ROOM_RE = /^[A-Za-z0-9_-]{3,40}$/;

// roomId -> [socketId, ...]
const rooms = {};
// roomId -> [{ sender, data, "socket-id-sender" }, ...]
const messages = {};

export const connectToSocket = (server, corsOptions) => {
    const io = new Server(server, { cors: corsOptions });

    io.on("connection", (socket) => {
        socket.on("join-call", (roomId) => {
            if (typeof roomId !== "string" || !ROOM_RE.test(roomId) || socket.data.room) return;

            socket.data.room = roomId;
            socket.join(roomId);

            if (!rooms[roomId]) rooms[roomId] = [];
            rooms[roomId].push(socket.id);

            io.to(roomId).emit("user-joined", socket.id, rooms[roomId]);

            // Catch the newcomer up on the chat so far
            (messages[roomId] || []).forEach((m) => {
                socket.emit("chat-message", m.data, m.sender, m["socket-id-sender"]);
            });
        });

        socket.on("signal", (toId, message) => {
            if (typeof toId !== "string") return;

            // Only relay between people who are in the same room
            const room = socket.data.room;
            if (!room || !rooms[room]?.includes(toId)) return;

            io.to(toId).emit("signal", socket.id, message);
        });

        socket.on("chat-message", (data, sender) => {
            const room = socket.data.room;
            if (!room || typeof data !== "string") return;

            const text = data.trim().slice(0, MAX_MESSAGE_LENGTH);
            if (!text) return;
            const name = (typeof sender === "string" ? sender.trim() : "").slice(0, MAX_NAME_LENGTH) || "Guest";

            if (!messages[room]) messages[room] = [];
            messages[room].push({ sender: name, data: text, "socket-id-sender": socket.id });
            if (messages[room].length > MAX_STORED_MESSAGES) messages[room].shift();

            io.to(room).emit("chat-message", text, name, socket.id);
        });

        socket.on("disconnect", () => {
            const room = socket.data.room;
            if (!room || !rooms[room]) return;

            rooms[room] = rooms[room].filter((id) => id !== socket.id);
            io.to(room).emit("user-left", socket.id);

            // Last one out clears the room and its chat history
            if (rooms[room].length === 0) {
                delete rooms[room];
                delete messages[room];
            }
        });
    });

    return io;
};
