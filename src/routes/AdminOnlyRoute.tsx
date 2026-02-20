import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

export default function AdminOnlyRoute() {
  const { loading, isAdmin } = useAuth();

  if (loading) return <LoadingSpinner label="Checking access…" fullScreen />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  return <Outlet />;
}
