import "dotenv/config";

export const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

export const corsOptions = {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
};
