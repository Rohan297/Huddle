# Huddle

A video calling app that runs in the browser. Pick a meeting code, share it with someone, and you're talking face to face. No downloads, no installs.

I built this to understand how real-time video actually works under the hood: WebRTC for the calls, Socket.IO to get people connected, and a small Node/Mongo backend for accounts and meeting history.

## What it does

- Video and audio calls with multiple people in the same room
- Screen sharing
- In-call chat (late joiners see what they missed)
- Sign up and log in, with passwords hashed using bcrypt and sessions handled with JWTs
- A history page that lists the meeting codes you've joined, with a "join again" button
- Guest mode: each guest gets their own fresh room, so strangers don't end up in the same call

## Built with

**Frontend:** React, React Router, Material UI, socket.io-client, Axios
**Backend:** Node.js, Express, Socket.IO, MongoDB with Mongoose
**Calls:** WebRTC, with Google's public STUN server for connecting peers (and an optional TURN server)

## Running it locally

You'll need Node 18+ and a MongoDB instance (local, or a free Atlas cluster).

```bash
git clone <your-repo-url>
cd Zoom-main
```

**Backend**

```bash
cd backend
npm install
cp .env.example .env     # then fill in MONGO_URI and JWT_SECRET
npm run dev
```

It starts on port 8000 unless you set `PORT`. To make a `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Frontend**

```bash
cd frontend
npm install
cp .env.example .env     # points at http://localhost:8000 by default
npm start
```

Open http://localhost:3000, create an account, and start a meeting. To test a call with yourself, open the same room in a second tab or a different browser.

## Tests

```bash
cd backend && npm test      # API validation, auth checks and the socket signalling
cd frontend && npm test
```

## Environment variables

| Where | Name | What it's for |
| --- | --- | --- |
| backend | `MONGO_URI` | MongoDB connection string |
| backend | `JWT_SECRET` | Secret used to sign login tokens |
| backend | `CLIENT_ORIGIN` | Frontend URL(s) allowed to talk to the API, comma separated (default `http://localhost:3000`) |
| backend | `PORT` | Port for the server (default `8000`) |
| frontend | `REACT_APP_API_URL` | URL of the backend (default `http://localhost:8000`) |
| frontend | `REACT_APP_TURN_URL`, `REACT_APP_TURN_USERNAME`, `REACT_APP_TURN_CREDENTIAL` | Optional TURN server, handy when people are on strict networks |

## How a call comes together

1. You open a room link, and the browser joins a Socket.IO room named after it.
2. The server tells everyone already in the room that you've arrived.
3. Each pair of people trades WebRTC offers, answers and ICE candidates through the server (this is called signalling).
4. Once that's done, video and audio flow directly between browsers. The server only handles the setup and the chat.

## Project layout

```
backend/
  src/
    app.js                  Express + Mongo setup
    controllers/            auth/history logic and the Socket.IO signalling
    middleware/auth.js      JWT signing and the login check
    models/                 User and Meeting schemas
    routes/                 /api/v1/users endpoints
  test/                     API and socket tests
frontend/
  src/
    pages/                  landing, auth, home, history, and the call screen
    contexts/AuthContext    login/register/history calls
    utils/                  withAuth (redirects when logged out), meeting codes, error messages
```

## API

All routes live under `/api/v1/users`. The last two need an `Authorization: Bearer <token>` header.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/register` | Create an account |
| POST | `/login` | Log in, returns a token (valid for 7 days) |
| POST | `/add_to_activity` | Save a meeting code to your history |
| GET | `/get_all_activity` | Get your saved meetings, newest first |

There's also a `GET /health` on the server root for uptime checks.
