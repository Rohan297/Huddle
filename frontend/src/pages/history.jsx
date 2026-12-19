import React, { useContext, useEffect, useState } from 'react'
import { AuthContext } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardActions, CardContent, IconButton, Typography } from '@mui/material';
import HomeIcon from '@mui/icons-material/Home';
import withAuth from '../utils/withAuth';
import { getErrorMessage } from '../utils/errors';

const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    return `${day}/${month}/${date.getFullYear()}`;
}

function History() {
    const { getHistoryOfUser } = useContext(AuthContext);
    const navigate = useNavigate();

    const [meetings, setMeetings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        const fetchHistory = async () => {
            try {
                const history = await getHistoryOfUser();
                if (!cancelled) setMeetings(Array.isArray(history) ? history : []);
            } catch (err) {
                if (!cancelled) setError(getErrorMessage(err));
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        fetchHistory();
        return () => { cancelled = true; };
    }, [getHistoryOfUser]);

    return (
        <div className="historyPage">
            <IconButton onClick={() => navigate("/home")} aria-label="Home">
                <HomeIcon />
            </IconButton>

            {loading && <Typography sx={{ p: 2 }}>Loading...</Typography>}
            {error && <Typography sx={{ p: 2 }} color="error">{error}</Typography>}
            {!loading && !error && meetings.length === 0 && (
                <Typography sx={{ p: 2 }} color="text.secondary">
                    No meetings yet. Join one and it'll show up here.
                </Typography>
            )}

            {meetings.map((m) => (
                <Card key={m._id} variant="outlined" sx={{ m: 1 }}>
                    <CardContent>
                        <Typography sx={{ fontSize: 14 }} color="text.secondary" gutterBottom>
                            Code: {m.meetingCode}
                        </Typography>
                        <Typography sx={{ mb: 1.5 }} color="text.secondary">
                            Date: {formatDate(m.date)}
                        </Typography>
                    </CardContent>
                    <CardActions>
                        <Button size="small" onClick={() => navigate(`/meet/${m.meetingCode}`)}>
                            Join again
                        </Button>
                    </CardActions>
                </Card>
            ))}
        </div>
    )
}

export default withAuth(History)
