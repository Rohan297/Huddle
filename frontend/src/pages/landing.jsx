import React from 'react'
import "../App.css"
import { Link, useNavigate } from 'react-router-dom'
import { generateMeetingCode } from '../utils/meetingCode'

export default function LandingPage() {
    const navigate = useNavigate();

    return (
        <div className='landingPageContainer'>
            <nav>
                <div className='navHeader'>
                    <h2>Huddle</h2>
                </div>
                <div className='navlist'>
                    {/* Each guest gets their own fresh room instead of everyone landing in the same one */}
                    <p onClick={() => navigate(`/meet/${generateMeetingCode()}`)}>Join as Guest</p>
                    <p onClick={() => navigate("/auth")}>Register</p>
                    <div onClick={() => navigate("/auth")} role='button'>
                        <p>Login</p>
                    </div>
                </div>
            </nav>

            <div className="landingMainContainer">
                <div>
                    <h1><span style={{ color: "#FF9839" }}>Connect</span> with your loved ones</h1>

                    <p>Close the distance with Huddle</p>
                    <div role='button'>
                        <Link to="/auth">Get Started</Link>
                    </div>
                </div>
                <div>
                    <img src="/mobile.png" alt="" />
                </div>
            </div>
        </div>
    )
}
