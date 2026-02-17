import React from 'react';
import { Navigate, Outlet, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

export default function CocGuardRoute() {
  const { profile, loading } = useAuth();
  const params = useParams();

  const cocNumber = Number(params.cocNumber);

  if (loading) return <LoadingSpinner label="Loading profile…" />;
  if (!profile) return <Navigate to="/login" replace />;

  if (Number.isFinite(cocNumber) && cocNumber > profile.current_coc) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
