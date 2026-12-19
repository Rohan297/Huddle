// Set REACT_APP_API_URL in frontend/.env to point at your deployed backend.
// Falls back to the local dev server.
const server = process.env.REACT_APP_API_URL || "http://localhost:8000";

export default server;
