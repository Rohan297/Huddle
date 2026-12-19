import { Router } from "express";
import rateLimit from "express-rate-limit";
import { addToHistory, getUserHistory, login, register } from "../controllers/user.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Slow down password guessing and mass sign-ups
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts, try again in a few minutes" },
});

router.post("/login", authLimiter, login);
router.post("/register", authLimiter, register);
router.post("/add_to_activity", requireAuth, addToHistory);
router.get("/get_all_activity", requireAuth, getUserHistory);

export default router;
