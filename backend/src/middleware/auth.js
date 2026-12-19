import jwt from "jsonwebtoken";
import httpStatus from "http-status";

export const signToken = (user) =>
    jwt.sign({ username: user.username }, process.env.JWT_SECRET, {
        expiresIn: "7d",
    });

// Expects "Authorization: Bearer <token>"
export const requireAuth = (req, res, next) => {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
        return res.status(httpStatus.UNAUTHORIZED).json({ message: "Please log in first" });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        req.user = { username: payload.username };
        next();
    } catch {
        return res
            .status(httpStatus.UNAUTHORIZED)
            .json({ message: "Your session has expired, please log in again" });
    }
};
