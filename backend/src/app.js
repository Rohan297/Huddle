import "./config.js";
import express from "express";
import { createServer } from "node:http";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";

import { connectToSocket } from "./controllers/socketManager.js";
import userRoutes from "./routes/users.routes.js";
import { corsOptions } from "./config.js";

const app = express();
const server = createServer(app);
connectToSocket(server, corsOptions);

app.set("port", process.env.PORT || 8000);
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({ limit: "40kb", extended: true }));

app.get("/health", (req, res) => res.json({ ok: true }));
app.use("/api/v1/users", userRoutes);

app.use((req, res) => res.status(404).json({ message: "Not found" }));

const start = async () => {
    const missing = ["MONGO_URI", "JWT_SECRET"].filter((key) => !process.env[key]);
    if (missing.length) {
        console.error(`Missing ${missing.join(" and ")}. Copy .env.example to .env and fill it in.`);
        process.exit(1);
    }

    const connection = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${connection.connection.host}`);

    server.listen(app.get("port"), () => {
        console.log(`Listening on port ${app.get("port")}`);
    });
};

start().catch((err) => {
    console.error("Failed to start:", err.message);
    process.exit(1);
});
