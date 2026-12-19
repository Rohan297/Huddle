# Huddle

A video calling app that runs in the browser. Pick a meeting code, share it with someone, and you're talking face to face. No downloads, no installs.

I built this to understand how real-time video actually works under the hood: WebRTC for the calls, Socket.IO to get people connected, and a small Node/Mongo backend for accounts and meeting history.

## What it does

- Video and audio calls with multiple people in the same room
- Screen sharing
- In-call chat (late joiners see what they missed)
- Sign up and log in, with passwords hash# Huddle — Real-Time Video Conferencing

A browser-based video conferencing application built with the MERN stack, WebRTC, and Socket.IO. Create a meeting, share the meeting code, and connect face-to-face — no downloads or installations required.

**[Live Demo](https://huddle-six-umber.vercel.app/)** · **[GitHub Repository](https://github.com/Rohan297/Huddle)**

## Features

- **Real-Time Video & Audio:** Multi-participant video conferencing powered by WebRTC.
- **Screen Sharing:** Share your screen with other meeting participants.
- **In-Call Chat:** Real-time messaging, including message history for late joiners.
- **Authentication:** User registration and login with bcrypt password hashing and JWT-based authentication.
- **Meeting History:** View previously joined meetings and rejoin using saved meeting codes.
- **Guest Mode:** Guests receive independent meeting rooms to prevent unintended room sharing.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, React Router, Material UI, Axios |
| Backend | Node.js, Express.js |
| Real-Time Communication | Socket.IO |
| Video & Audio | WebRTC |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |

## Architecture: How a Call Works

Huddle uses WebRTC for peer-to-peer media communication and Socket.IO for signalling.

1. A participant joins a meeting room through a unique meeting code.
2. The Socket.IO server notifies existing participants about the new connection.
3. Participants exchange WebRTC offers, answers, and ICE candidates through Socket.IO.
4. Once the peer connections are established, audio and video streams flow directly between browsers.
5. Socket.IO also handles real-time chat and meeting coordination.

The backend handles authentication, meeting history, and signalling, while WebRTC handles the actual media streams.

## Project Structure

```text
Huddle/
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── app.js
│   │   └── config.js
│   ├── test/
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── contexts/
│   │   └── utils/
│   ├── package.json
│   └── .env.example
│
└── README.md
```

## Running Locally

### Prerequisites

- Node.js 18 or later
- MongoDB instance (local MongoDB or MongoDB Atlas)
- npm

### 1. Clone the repository

```bash
git clone https://github.com/Rohan297/Huddle.git
cd Huddle
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a template.

Configure:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
PORT=8000
CLIENT_ORIGIN=http://localhost:3000
```

Start the backend:

```bash
npm run dev
```

The backend runs on port `8000` by default.

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file using `.env.example` as a template.

Configure:

```env
REACT_APP_API_URL=http://localhost:8000
```

Start the frontend:

```bash
npm start
```

Open **http://localhost:3000** in your browser.

Create an account, start a meeting, and share its meeting code with another participant.

## Environment Variables

| Location | Variable | Description |
|---|---|---|
| Backend | `MONGO_URI` | MongoDB connection string |
| Backend | `JWT_SECRET` | Secret used for signing JWTs |
| Backend | `CLIENT_ORIGIN` | Allowed frontend origin(s) for CORS |
| Backend | `PORT` | Backend server port |
| Frontend | `REACT_APP_API_URL` | Backend API URL |
| Frontend | `REACT_APP_TURN_URL` | Optional TURN server URL |
| Frontend | `REed using bcrypt and sessions handled with JWTs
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
