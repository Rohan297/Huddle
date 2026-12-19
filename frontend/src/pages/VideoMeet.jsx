import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom';
import io from "socket.io-client";
import { Badge, Button, IconButton, TextField } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import CallEndIcon from '@mui/icons-material/CallEnd'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'
import ChatIcon from '@mui/icons-material/Chat'
import styles from "../styles/videoComponent.module.css";
import server from '../environment';
import { MEETING_CODE_RE } from '../utils/meetingCode';

// STUN is enough for most home networks. Add a TURN server (see frontend/.env.example)
// so calls also work across strict firewalls and mobile networks.
const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];
if (process.env.REACT_APP_TURN_URL) {
    iceServers.push({
        urls: process.env.REACT_APP_TURN_URL,
        username: process.env.REACT_APP_TURN_USERNAME,
        credential: process.env.REACT_APP_TURN_CREDENTIAL,
    });
}
const peerConfig = { iceServers };

// A black frame / silent audio stand in for a camera or mic that's off, so every
// connection always has a video and an audio sender and we can swap tracks freely.
const makeBlackTrack = () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 640, height: 480 });
    canvas.getContext('2d').fillRect(0, 0, 640, 480);
    const track = canvas.captureStream().getVideoTracks()[0];
    track.enabled = false;
    return track;
}

const makeSilentTrack = () => {
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const dest = ctx.createMediaStreamDestination();
    oscillator.connect(dest);
    oscillator.start();
    ctx.resume().catch(() => { });
    const track = dest.stream.getAudioTracks()[0];
    track.enabled = false;
    return track;
}

export default function VideoMeetComponent() {
    const { code } = useParams();
    const navigate = useNavigate();
    const validCode = MEETING_CODE_RE.test(code || "");

    const socketRef = useRef(null);
    const socketIdRef = useRef(null);
    const localVideoRef = useRef(null);
    const chatEndRef = useRef(null);

    const peers = useRef({});            // socketId -> RTCPeerConnection
    const pendingIce = useRef({});       // socketId -> ICE candidates that arrived too early
    const cameraTrack = useRef(null);
    const micTrack = useRef(null);
    const screenTrack = useRef(null);
    const blackTrack = useRef(null);
    const silentTrack = useRef(null);
    const localStream = useRef(null);
    const chatOpenRef = useRef(false);

    const [videoAvailable, setVideoAvailable] = useState(false);
    const [audioAvailable, setAudioAvailable] = useState(false);
    const [video, setVideo] = useState(false);
    const [audio, setAudio] = useState(false);
    const [screen, setScreen] = useState(false);
    const [screenAvailable] = useState(Boolean(navigator.mediaDevices?.getDisplayMedia));

    const [showChat, setShowChat] = useState(false);
    const [messages, setMessages] = useState([]);
    const [message, setMessage] = useState("");
    const [unread, setUnread] = useState(0);

    const [inLobby, setInLobby] = useState(true);
    const [username, setUsername] = useState("");
    const [copied, setCopied] = useState(false);

    const [videos, setVideos] = useState([]);

    // Work out which tracks we should be sending right now and push them to the
    // local preview and to every peer. No renegotiation needed: replaceTrack swaps in place.
    const applyTracks = useCallback(() => {
        if (!blackTrack.current) blackTrack.current = makeBlackTrack();
        if (!silentTrack.current) silentTrack.current = makeSilentTrack();

        const v = screenTrack.current || cameraTrack.current || blackTrack.current;
        const a = micTrack.current || silentTrack.current;

        localStream.current = new MediaStream([v, a]);
        if (localVideoRef.current) localVideoRef.current.srcObject = localStream.current;

        Object.values(peers.current).forEach((pc) => {
            pc.getSenders().forEach((sender) => {
                if (sender.track?.kind === "video" && sender.track !== v) sender.replaceTrack(v).catch(console.error);
                if (sender.track?.kind === "audio" && sender.track !== a) sender.replaceTrack(a).catch(console.error);
            });
        });
    }, []);

    const stopTrack = (ref) => {
        ref.current?.stop();
        ref.current = null;
    };

    const acquire = useCallback(async (kind) => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ [kind]: true });
            const track = stream.getTracks()[0];
            if (kind === "video") {
                cameraTrack.current = track;
                setVideoAvailable(true);
                setVideo(true);
            } else {
                micTrack.current = track;
                setAudioAvailable(true);
                setAudio(true);
            }
            return true;
        } catch (e) {
            console.warn(`No ${kind} access:`, e.name);
            if (kind === "video") setVideoAvailable(false); else setAudioAvailable(false);
            return false;
        }
    }, []);

    // Ask for camera and mic once, when the page opens
    useEffect(() => {
        if (!validCode) return;
        let cancelled = false;

        (async () => {
            await Promise.all([acquire("video"), acquire("audio")]);
            if (!cancelled) applyTracks();
        })();

        return () => { cancelled = true; };
    }, [validCode, acquire, applyTracks]);

    // The preview <video> element changes when we move from lobby to call
    useEffect(() => {
        if (localVideoRef.current && localStream.current) {
            localVideoRef.current.srcObject = localStream.current;
        }
    }, [inLobby]);

    // Tidy up when leaving the page
    useEffect(() => {
        return () => {
            socketRef.current?.disconnect();
            Object.values(peers.current).forEach((pc) => pc.close());
            peers.current = {};
            [cameraTrack, micTrack, screenTrack, blackTrack, silentTrack].forEach(stopTrack);
        };
    }, []);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, showChat]);

    const sendSignal = (toId, payload) => {
        socketRef.current?.emit("signal", toId, JSON.stringify(payload));
    };

    const createPeer = (peerId) => {
        const pc = new RTCPeerConnection(peerConfig);

        pc.onicecandidate = (event) => {
            if (event.candidate) sendSignal(peerId, { ice: event.candidate });
        };

        pc.ontrack = (event) => {
            const stream = event.streams[0];
            if (!stream) return;
            setVideos((prev) =>
                prev.some((v) => v.socketId === peerId)
                    ? prev.map((v) => (v.socketId === peerId ? { ...v, stream } : v))
                    : [...prev, { socketId: peerId, stream }]
            );
        };

        localStream.current.getTracks().forEach((track) => pc.addTrack(track, localStream.current));

        peers.current[peerId] = pc;
        return pc;
    };

    const handleSignal = async (fromId, raw) => {
        if (fromId === socketIdRef.current) return;

        let signal;
        try {
            signal = JSON.parse(raw);
        } catch {
            return;
        }

        const pc = peers.current[fromId] || createPeer(fromId);

        try {
            if (signal.sdp) {
                await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

                // Candidates can show up before the offer does, so hold them until now
                for (const candidate of pendingIce.current[fromId] || []) {
                    await pc.addIceCandidate(new RTCIceCandidate(candidate));
                }
                delete pendingIce.current[fromId];

                if (signal.sdp.type === "offer") {
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);
                    sendSignal(fromId, { sdp: pc.localDescription });
                }
            }

            if (signal.ice) {
                if (pc.remoteDescription) {
                    await pc.addIceCandidate(new RTCIceCandidate(signal.ice));
                } else {
                    (pendingIce.current[fromId] ||= []).push(signal.ice);
                }
            }
        } catch (e) {
            console.error("Signalling error:", e);
        }
    };

    const addMessage = (data, sender, senderSocketId) => {
        setMessages((prev) => [...prev, { sender, data }]);
        if (senderSocketId !== socketIdRef.current && !chatOpenRef.current) {
            setUnread((n) => n + 1);
        }
    };

    const connectToSocketServer = () => {
        const socket = io(server);
        socketRef.current = socket;

        socket.on("signal", handleSignal);
        socket.on("chat-message", addMessage);

        socket.on("connect", () => {
            socketIdRef.current = socket.id;
            socket.emit("join-call", code);
        });

        socket.on("user-left", (id) => {
            peers.current[id]?.close();
            delete peers.current[id];
            delete pendingIce.current[id];
            setVideos((prev) => prev.filter((v) => v.socketId !== id));
        });

        socket.on("user-joined", async (id, clients) => {
            // Existing members just wait for the newcomer's offer; the newcomer calls everyone.
            if (id !== socket.id) return;

            for (const peerId of clients) {
                if (peerId === socket.id) continue;
                const pc = peers.current[peerId] || createPeer(peerId);
                try {
                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);
                    sendSignal(peerId, { sdp: pc.localDescription });
                } catch (e) {
                    console.error("Couldn't create offer:", e);
                }
            }
        });
    };

    const connect = () => {
        if (!username.trim()) return;
        applyTracks();
        setInLobby(false);
        connectToSocketServer();
    };

    const handleVideo = async () => {
        if (video) {
            stopTrack(cameraTrack);
            setVideo(false);
        } else {
            await acquire("video");
        }
        applyTracks();
    };

    const handleAudio = async () => {
        if (audio) {
            stopTrack(micTrack);
            setAudio(false);
        } else {
            await acquire("audio");
        }
        applyTracks();
    };

    const stopScreenShare = () => {
        stopTrack(screenTrack);
        setScreen(false);
        applyTracks();
    };

    const handleScreen = async () => {
        if (screen) {
            stopScreenShare();
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
            const track = stream.getVideoTracks()[0];
            track.onended = stopScreenShare; // user hit the browser's own "Stop sharing"
            screenTrack.current = track;
            setScreen(true);
            applyTracks();
        } catch (e) {
            console.warn("Screen share cancelled:", e.name);
        }
    };

    const handleEndCall = () => {
        navigate(localStorage.getItem("token") ? "/home" : "/");
    };

    const toggleChat = () => {
        const next = !showChat;
        chatOpenRef.current = next;
        setShowChat(next);
        if (next) setUnread(0);
    };

    const sendMessage = () => {
        if (!message.trim()) return;
        socketRef.current?.emit("chat-message", message, username.trim());
        setMessage("");
    };

    const copyInviteLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (e) {
            console.warn("Couldn't copy link", e);
        }
    };

    if (!validCode) {
        return (
            <div className="notFound">
                <h1>That meeting code isn't valid</h1>
                <p>Codes are 3-40 characters: letters, numbers, dashes or underscores.</p>
                <Link to="/">Back to the start</Link>
            </div>
        );
    }

    return (
        <div>
            {inLobby ?
                <div className="lobby">
                    <h2>Enter into Lobby</h2>
                    <p className="lobbyCode">Meeting code: <strong>{code}</strong></p>

                    <div className="lobbyForm">
                        <TextField
                            label="Your name"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") connect(); }}
                            variant="outlined"
                            autoFocus
                        />
                        <Button variant="contained" onClick={connect} disabled={!username.trim()}>Connect</Button>
                        <Button variant="outlined" onClick={copyInviteLink}>{copied ? "Copied!" : "Copy invite link"}</Button>
                    </div>

                    {!videoAvailable && <p className="lobbyNote">Camera isn't available. You'll join without video.</p>}
                    {!audioAvailable && <p className="lobbyNote">Microphone isn't available. You'll join muted.</p>}

                    <div>
                        <video className="lobbyPreview" ref={localVideoRef} autoPlay playsInline muted></video>
                    </div>
                </div>
                :
                <div className={styles.meetVideoContainer}>

                    {showChat && <div className={styles.chatRoom}>
                        <div className={styles.chatContainer}>
                            <h1>Chat</h1>

                            <div className={styles.chattingDisplay}>
                                {messages.length !== 0 ? messages.map((item, index) => (
                                    <div style={{ marginBottom: "20px" }} key={index}>
                                        <p style={{ fontWeight: "bold" }}>{item.sender}</p>
                                        <p>{item.data}</p>
                                    </div>
                                )) : <p>No messages yet</p>}
                                <div ref={chatEndRef} />
                            </div>

                            <div className={styles.chattingArea}>
                                <TextField
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === "Enter") sendMessage(); }}
                                    label="Type a message"
                                    variant="outlined"
                                    size="small"
                                />
                                <Button variant='contained' onClick={sendMessage}>Send</Button>
                            </div>
                        </div>
                    </div>}

                    <div className={styles.buttonContainers}>
                        <IconButton onClick={handleVideo} style={{ color: "white" }} aria-label="Toggle camera">
                            {video ? <VideocamIcon /> : <VideocamOffIcon />}
                        </IconButton>
                        <IconButton onClick={handleEndCall} style={{ color: "red" }} aria-label="Leave call">
                            <CallEndIcon />
                        </IconButton>
                        <IconButton onClick={handleAudio} style={{ color: "white" }} aria-label="Toggle microphone">
                            {audio ? <MicIcon /> : <MicOffIcon />}
                        </IconButton>

                        {screenAvailable &&
                            <IconButton onClick={handleScreen} style={{ color: "white" }} aria-label="Toggle screen share">
                                {screen ? <ScreenShareIcon /> : <StopScreenShareIcon />}
                            </IconButton>}

                        <Badge badgeContent={unread} max={999} color='warning'>
                            <IconButton onClick={toggleChat} style={{ color: "white" }} aria-label="Toggle chat">
                                <ChatIcon />
                            </IconButton>
                        </Badge>
                    </div>

                    <video className={styles.meetUserVideo} ref={localVideoRef} autoPlay playsInline muted></video>

                    <div className={styles.conferenceView}>
                        {videos.map((v) => (
                            <div key={v.socketId}>
                                <video
                                    data-socket={v.socketId}
                                    ref={ref => {
                                        if (ref && ref.srcObject !== v.stream) ref.srcObject = v.stream;
                                    }}
                                    autoPlay
                                    playsInline
                                />
                            </div>
                        ))}
                    </div>
                </div>
            }
        </div>
    )
}
