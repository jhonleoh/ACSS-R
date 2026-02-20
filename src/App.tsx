import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from './pages/Login';
import NotFoundPage from './pages/NotFound';
import ProtectedRoute from './routes/ProtectedRoute';
import CocGuardRoute from './routes/CocGuardRoute';
import AdminOnlyRoute from './routes/AdminOnlyRoute';
import { useAuth } from './contexts/AuthContext';
import LoadingSpinner from './components/LoadingSpinner';

// Lazy-loaded pages for code splitting
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPassword'));
const DashboardPage = lazy(() => import('./pages/Dashboard'));
const LearningOutcomePage = lazy(() => import('./pages/LearningOutcome'));
const QuizPage = lazy(() => import('./pages/Quiz'));
const AdminPage = lazy(() => import('./pages/Admin'));

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Loading…" fullScreen />;
  return <Navigate to={user ? '/dashboard' : '/login'} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading…" fullScreen />}>
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />

        <Route element={<CocGuardRoute />}>
          <Route path="/coc/:cocNumber/lo/:loId" element={<LearningOutcomePage />} />
          <Route path="/quiz/:cocNumber/:loId" element={<QuizPage />} />
        </Route>

        <Route element={<AdminOnlyRoute />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}
