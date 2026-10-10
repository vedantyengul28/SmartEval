import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types/user';
import { LoadingState } from '../ui/LoadingState';

/** Redirects to /login when signed out, or to the user's own dashboard on role mismatch. */
export function ProtectedRoute({ role }: {role: UserRole;}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingState variant="workspace" label="Restoring session" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={`/${user.role}/dashboard`} replace />;
  return <Outlet />;
}