import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

// Wrap a page with this to keep logged-out visitors out of it.
const withAuth = (WrappedComponent) => {
    const AuthComponent = (props) => {
        const navigate = useNavigate();
        const isAuthenticated = Boolean(localStorage.getItem("token"));

        useEffect(() => {
            if (!isAuthenticated) navigate("/auth", { replace: true });
        }, [isAuthenticated, navigate]);

        return isAuthenticated ? <WrappedComponent {...props} /> : null;
    };

    return AuthComponent;
};

export default withAuth;
