import React from 'react';
import { Navigate, Outlet, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { effectiveUnlockedCoc } from '../lib/utils';

export default function CocGuardRoute() {
  const { profile, loading } = useAuth();
  const params = useParams();

  const cocNumber = Number(params.cocNumber);

  if (loading) return <LoadingSpinner label="Loading profile…" fullScreen />;
  if (!profile) return <Navigate to="/login" replace />;

  const unlocked = effectiveUnlockedCoc(profile);

  if (Number.isFinite(cocNumber) && cocNumber > unlocked) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
