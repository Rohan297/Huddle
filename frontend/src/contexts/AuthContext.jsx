import axios from "axios";
import { createContext, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";

export const AuthContext = createContext({});

const client = axios.create({
    baseURL: `${server}/api/v1/users`,
});

// Attach the login token to every request
client.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

export const AuthProvider = ({ children }) => {
    const navigate = useNavigate();

    // If the server says our session is no good, send the user back to log in
    useEffect(() => {
        const id = client.interceptors.response.use(
            (res) => res,
            (err) => {
                const url = err.config?.url || "";
                const isAuthCall = url.includes("/login") || url.includes("/register");
                if (err.response?.status === 401 && !isAuthCall) {
                    localStorage.removeItem("token");
                    navigate("/auth");
                }
                return Promise.reject(err);
            }
        );
        return () => client.interceptors.response.eject(id);
    }, [navigate]);

    const value = useMemo(
        () => ({
            handleRegister: async (name, username, password) => {
                const res = await client.post("/register", { name, username, password });
                return res.data.message;
            },

            handleLogin: async (username, password) => {
                const res = await client.post("/login", { username, password });
                localStorage.setItem("token", res.data.token);
                navigate("/home");
            },

            getHistoryOfUser: async () => {
                const res = await client.get("/get_all_activity");
                return res.data;
            },

            addToUserHistory: async (meetingCode) => {
                return client.post("/add_to_activity", { meeting_code: meetingCode });
            },
        }),
        [navigate]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
