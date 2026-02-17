import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from './pages/Login';
import DashboardPage from './pages/Dashboard';
import LearningOutcomePage from './pages/LearningOutcome';
import QuizPage from './pages/Quiz';
import NotFoundPage from './pages/NotFound';
import ProtectedRoute from './routes/ProtectedRoute';
import CocGuardRoute from './routes/CocGuardRoute';
import AdminOnlyRoute from './routes/AdminOnlyRoute';
import AdminSeedPage from './pages/AdminSeed';
import { useAuth } from './contexts/AuthContext';
import LoadingSpinner from './components/LoadingSpinner';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Loading…" />;
  return <Navigate to={user ? '/dashboard' : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />

        <Route element={<CocGuardRoute />}>
          <Route path="/coc/:cocNumber/lo/:loId" element={<LearningOutcomePage />} />
          <Route path="/quiz/:cocNumber/:loId" element={<QuizPage />} />
        </Route>

        <Route element={<AdminOnlyRoute />}>
          <Route path="/admin/seed" element={<AdminSeedPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
