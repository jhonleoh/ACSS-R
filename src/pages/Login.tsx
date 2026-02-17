import React, { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export default function LoginPage() {
  const { user, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useAuth();
  const { push } = useToast();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const redirectTo = useMemo(() => {
    const state = location.state as { from?: string } | null;
    return state?.from ?? '/dashboard';
  }, [location.state]);

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (!email || !password) {
        push('Please enter email and password.', 'error');
        return;
      }
      if (mode === 'login') {
        await signInWithEmail(email, password);
        navigate(redirectTo, { replace: true });
      } else {
        await signUpWithEmail(email, password, displayName);
        navigate('/dashboard', { replace: true });
      }
    } catch (err: any) {
      push(err?.message ?? 'Authentication failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate(redirectTo, { replace: true });
    } catch (err: any) {
      push(err?.message ?? 'Google sign-in failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!email) {
      push('Enter your email first, then tap "Reset password".', 'info');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email);
      push('Password reset email sent (check inbox/spam).', 'success');
    } catch (err: any) {
      push(err?.message ?? 'Could not send reset email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-64px)] max-w-7xl items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="text-lg font-semibold">ACSS-R</div>
        <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Login to continue your TESDA CSS NC II review.
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`rounded-md border px-3 py-2 text-sm ${
              mode === 'login'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`rounded-md border px-3 py-2 text-sm ${
              mode === 'signup'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900'
            }`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3">
          {mode === 'signup' ? (
            <label className="block">
              <div className="mb-1 text-xs text-slate-600 dark:text-slate-300">Display name (optional)</div>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                placeholder="Juan Dela Cruz"
                autoComplete="name"
              />
            </label>
          ) : null}

          <label className="block">
            <div className="mb-1 text-xs text-slate-600 dark:text-slate-300">Email</div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
              placeholder="student@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label className="block">
            <div className="mb-1 text-xs text-slate-600 dark:text-slate-300">Password</div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
              placeholder="••••••••"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </label>

          <button
            disabled={busy}
            className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950"
          >
            {busy ? 'Please wait…' : mode === 'login' ? 'Login' : 'Create account'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={google}
            className="w-full rounded-md border border-slate-200 bg-white px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-900"
          >
            Continue with Google
          </button>

          {mode === 'login' ? (
            <button
              type="button"
              disabled={busy}
              onClick={forgot}
              className="w-full rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-900"
            >
              Reset password
            </button>
          ) : null}
        </form>

        <div className="mt-6 text-xs text-slate-500 dark:text-slate-400">
          By using ACSS-R, you agree this is a reviewer tool and not an official TESDA system.
        </div>
      </div>
    </div>
  );
}
