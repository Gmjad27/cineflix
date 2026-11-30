import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useProfile } from "../context/ProfileContext";

const ProtectedRoute = ({ children }) => {
    const { activeProfile } = useProfile();
    const location = useLocation();

    if (!activeProfile) {
        return <Navigate to="/profiles" state={{ from: location }} replace />;
    }

    return children;
};

export default ProtectedRoute;
