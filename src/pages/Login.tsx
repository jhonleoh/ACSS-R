import React, { useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import Wordmark, { FULL_APP_NAME } from '../components/Wordmark';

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
      push('Enter your email first, then tap "Forgot password?".', 'info');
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
    <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6">
      <div className="animate-fade-in grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200/70 bg-white/85 shadow-2xl shadow-slate-900/10 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/70 dark:shadow-black/30 lg:grid-cols-[1.1fr_1fr]">
        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-sky-600 via-cyan-600 to-teal-600 p-8 text-white lg:block">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.25),transparent_40%),radial-gradient(circle_at_80%_70%,rgba(255,255,255,0.2),transparent_45%)]" />
          <div className="relative z-10 flex h-full flex-col">
            <Wordmark size="md" tone="light" tagline={FULL_APP_NAME} />
            <h1 className="mt-8 text-4xl font-bold leading-tight">
              Master the CSS NC II Core Competencies.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/85">
              Your comprehensive reviewer for Computer Systems Servicing.
              Track your progress through Install, Configure, Setup, and Maintain modules
              aligned with the latest TESDA Training Regulations.
            </p>
            <div className="mt-8 space-y-3 text-sm">
              <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-sm">Track module completion in real-time</div>
              <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-sm">Take 20-item quizzes with instant scoring</div>
              <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-sm">Unlock the next COC only after mastery</div>
            </div>
            <div className="mt-auto pt-8 text-xs text-white/80">
              {FULL_APP_NAME}
            </div>
          </div>
        </aside>

        <section className="p-6 sm:p-8">
          <div className="text-center lg:text-left">
            <Wordmark
              size="md"
              align="center"
              tagline={FULL_APP_NAME}
              className="mx-auto lg:mx-0 lg:items-start lg:text-left"
            />
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">Welcome back</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Sign in to access Android-based Computer Systems Servicing NCII modules, lessons, and competency assessments.
            </p>
          </div>

          <div className="mt-6 flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Sign up
            </button>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === 'signup' ? (
              <label className="block">
                <span className="field-label">Display name (optional)</span>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="input-field"
                  placeholder="Juan Dela Cruz"
                  autoComplete="name"
                />
              </label>
            ) : null}

            <label className="block">
              <span className="field-label">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="student@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="field-label mb-0">Password</span>
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={forgot}
                    disabled={busy}
                    className="text-xs font-semibold text-sky-600 hover:text-sky-700 disabled:opacity-60 dark:text-sky-400 dark:hover:text-sky-300"
                  >
                    Forgot password?
                  </button>
                ) : null}
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
              />
            </label>

            <button disabled={busy} className="btn-primary w-full">
              {busy ? 'Please wait…' : mode === 'login' ? 'Login' : 'Create account'}
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-slate-200 dark:border-slate-700" />
              <span className="px-3 text-xs text-slate-400 dark:text-slate-500">or</span>
              <div className="flex-1 border-t border-slate-200 dark:border-slate-700" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={google}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-all hover:border-slate-300 hover:shadow-sm active:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:active:bg-slate-700"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </button>
          </form>

          <div className="mt-8 text-center text-[11px] leading-relaxed text-slate-400 dark:text-slate-500 lg:text-left">
            ACSS-R is a learning support app for {FULL_APP_NAME} and is not an official TESDA system.
          </div>
        </section>
      </div>
    </div>
  );
}
