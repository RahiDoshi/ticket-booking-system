import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/**
 * ProtectedRoute
 *
 * Wraps any route that requires authentication.
 * If the user is not authenticated, redirects to /login
 * while preserving the attempted destination in location state,
 * so we can send them back after they log in.
 *
 * During the initial hydration check (isLoading), renders nothing
 * to avoid a flash of redirect before localStorage is read.
 */
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    // Avoid premature redirect while hydrating token from localStorage
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
