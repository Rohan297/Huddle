import React, { useContext, useState } from 'react'
import withAuth from '../utils/withAuth'
import { useNavigate } from 'react-router-dom'
import "../App.css";
import { Button, IconButton, TextField } from '@mui/material';
import RestoreIcon from '@mui/icons-material/Restore';
import { AuthContext } from '../contexts/AuthContext';
import { MEETING_CODE_RE, generateMeetingCode } from '../utils/meetingCode';

function HomeComponent() {
    const navigate = useNavigate();
    const [meetingCode, setMeetingCode] = useState("");
    const [error, setError] = useState("");

    const { addToUserHistory } = useContext(AuthContext);

    const joinMeeting = async (rawCode) => {
        const code = rawCode.trim();

        if (!MEETING_CODE_RE.test(code)) {
            setError("Use 3-40 characters: letters, numbers, dashes or underscores");
            return;
        }

        // Saving to history is a nice-to-have, so a hiccup there shouldn't block the call
        try {
            await addToUserHistory(code);
        } catch (e) {
            console.warn("Couldn't save meeting to history", e);
        }
        navigate(`/meet/${code}`);
    }

    return (
        <>
            <div className="navBar">
                <div style={{ display: "flex", alignItems: "center" }}>
                    <h2>Huddle</h2>
                </div>

                <div style={{ display: "flex", alignItems: "center" }}>
                    <IconButton onClick={() => navigate("/history")} aria-label="History">
                        <RestoreIcon />
                    </IconButton>
                    <p>History</p>

                    <Button onClick={() => {
                        localStorage.removeItem("token")
                        navigate("/auth")
                    }}>
                        Logout
                    </Button>
                </div>
            </div>

            <div className="meetContainer">
                <div className="leftPanel">
                    <div>
                        <h2>Quality video calls, without the fuss</h2>

                        <form
                            style={{ display: 'flex', gap: "10px", marginTop: "16px" }}
                            onSubmit={(e) => { e.preventDefault(); joinMeeting(meetingCode); }}
                        >
                            <TextField
                                value={meetingCode}
                                onChange={e => { setMeetingCode(e.target.value); setError(""); }}
                                label="Meeting Code"
                                variant="outlined"
                                error={Boolean(error)}
                                helperText={error}
                            />
                            <Button type="submit" variant='contained'>Join</Button>
                        </form>

                        <Button
                            sx={{ mt: 2 }}
                            variant="outlined"
                            onClick={() => joinMeeting(generateMeetingCode())}
                        >
                            Start a new meeting
                        </Button>
                    </div>
                </div>
                <div className='rightPanel'>
                    <img srcSet='/logo3.png' alt="" />
                </div>
            </div>
        </>
    )
}

export default withAuth(HomeComponent)
