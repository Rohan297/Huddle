import httpStatus from "http-status";
import bcrypt from "bcrypt";
import { User } from "../models/user.model.js";
import { Meeting } from "../models/meeting.model.js";
import { signToken } from "../middleware/auth.js";

const USERNAME_RE = /^[a-z0-9_.-]{3,30}$/;
const MEETING_CODE_RE = /^[A-Za-z0-9_-]{3,40}$/;

const isText = (v) => typeof v === "string";

const login = async (req, res) => {
    const { username, password } = req.body ?? {};

    if (!isText(username) || !isText(password) || !username.trim() || !password) {
        return res
            .status(httpStatus.BAD_REQUEST)
            .json({ message: "Username and password are required" });
    }

    try {
        const user = await User.findOne({ username: username.trim().toLowerCase() });
        const ok = user && (await bcrypt.compare(password, user.password));

        // Same message for "no such user" and "wrong password" so usernames can't be probed
        if (!ok) {
            return res
                .status(httpStatus.UNAUTHORIZED)
                .json({ message: "Invalid username or password" });
        }

        return res.status(httpStatus.OK).json({ token: signToken(user) });
    } catch (e) {
        console.error("login failed:", e);
        return res
            .status(httpStatus.INTERNAL_SERVER_ERROR)
            .json({ message: "Something went wrong, please try again" });
    }
};

const register = async (req, res) => {
    const { name, username, password } = req.body ?? {};

    if (!isText(name) || !isText(username) || !isText(password)) {
        return res
            .status(httpStatus.BAD_REQUEST)
            .json({ message: "Name, username and password are required" });
    }

    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanName) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Please enter your name" });
    }
    if (!USERNAME_RE.test(cleanUsername)) {
        return res.status(httpStatus.BAD_REQUEST).json({
            message: "Username must be 3-30 characters: letters, numbers, dots, dashes or underscores",
        });
    }
    if (password.length < 8 || password.length > 72) {
        return res
            .status(httpStatus.BAD_REQUEST)
            .json({ message: "Password must be between 8 and 72 characters" });
    }

    try {
        const existing = await User.findOne({ username: cleanUsername });
        if (existing) {
            return res.status(httpStatus.CONFLICT).json({ message: "That username is taken" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await new User({ name: cleanName, username: cleanUsername, password: hashedPassword }).save();

        return res.status(httpStatus.CREATED).json({ message: "Account created, you can log in now" });
    } catch (e) {
        // Two sign-ups racing for the same username hit the unique index
        if (e?.code === 11000) {
            return res.status(httpStatus.CONFLICT).json({ message: "That username is taken" });
        }
        console.error("register failed:", e);
        return res
            .status(httpStatus.INTERNAL_SERVER_ERROR)
            .json({ message: "Something went wrong, please try again" });
    }
};

const getUserHistory = async (req, res) => {
    try {
        const meetings = await Meeting.find({ user_id: req.user.username }).sort({ date: -1 });
        return res.json(meetings);
    } catch (e) {
        console.error("history fetch failed:", e);
        return res
            .status(httpStatus.INTERNAL_SERVER_ERROR)
            .json({ message: "Couldn't load your history" });
    }
};

const addToHistory = async (req, res) => {
    const { meeting_code } = req.body ?? {};

    if (!isText(meeting_code) || !MEETING_CODE_RE.test(meeting_code.trim())) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Invalid meeting code" });
    }

    try {
        await new Meeting({
            user_id: req.user.username,
            meetingCode: meeting_code.trim(),
        }).save();

        return res.status(httpStatus.CREATED).json({ message: "Added code to history" });
    } catch (e) {
        console.error("add to history failed:", e);
        return res
            .status(httpStatus.INTERNAL_SERVER_ERROR)
            .json({ message: "Couldn't save to your history" });
    }
};

export { login, register, getUserHistory, addToHistory };
