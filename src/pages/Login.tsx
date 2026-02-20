import React, { useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import Wordmark, { FULL_APP_NAME } from '../components/Wordmark';
import { friendlyErrorMessage, logFriendlyError } from '../lib/firebaseAuthErrors';

export default function LoginPage() {
  const { user, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useAuth();
  const { push } = useToast();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
    } catch (err: unknown) {
      logFriendlyError('Auth submit', err);
      const fallback = mode === 'login' ? 'Authentication failed.' : 'Could not create account.';
      push(friendlyErrorMessage(err, fallback), 'error');
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      logFriendlyError('Google sign-in', err);
      push(friendlyErrorMessage(err, 'Google sign-in failed.'), 'error');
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
    } catch (err: unknown) {
      logFriendlyError('Password reset', err);
      push(friendlyErrorMessage(err, 'Could not send reset email.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const features = [
    {
      icon: (
        <svg
          aria-hidden="true"
          className="h-5 w-5 text-white"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.5h3.75V21H3v-7.5zm7.125-4.5h3.75V21h-3.75V9zm7.125-6h3.75v18h-3.75V3z" />
        </svg>
      ),
      text: 'Track module completion in real-time',
    },
    {
      icon: (
        <svg
          aria-hidden="true"
          className="h-5 w-5 text-white"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 4.5h6m-6 15h6M6.75 3h10.5a2.25 2.25 0 012.25 2.25v13.5A2.25 2.25 0 0117.25 21H6.75a2.25 2.25 0 01-2.25-2.25V5.25A2.25 2.25 0 016.75 3z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 11.25l2.25 2.25 5.25-5.25" />
        </svg>
      ),
      text: 'Take 20-item quizzes with instant scoring',
    },
    {
      icon: (
        <svg
          aria-hidden="true"
          className="h-5 w-5 text-white"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V7.875a4.125 4.125 0 10-8.25 0V10.5m-.75 10.5h9a2.25 2.25 0 002.25-2.25V12.75a2.25 2.25 0 00-2.25-2.25h-9a2.25 2.25 0 00-2.25 2.25v6a2.25 2.25 0 002.25 2.25z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v1.5" />
        </svg>
      ),
      text: 'Unlock the next COC only after mastery',
    },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center px-3 py-4 sm:px-6 sm:py-8">
      <div className="animate-fade-in grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/50 bg-white/90 shadow-2xl shadow-slate-900/[0.08] backdrop-blur-xl dark:border-slate-700/50 dark:bg-slate-900/80 dark:shadow-black/30 lg:grid-cols-[1.1fr_1fr]">
        {/* Left panel - Hero */}
        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-sky-600 via-cyan-600 to-teal-600 p-10 text-white lg:flex lg:flex-col">
          {/* Decorative elements */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.2),transparent_40%),radial-gradient(circle_at_80%_70%,rgba(255,255,255,0.15),transparent_45%)]" />
          <div className="absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -top-10 -left-10 h-48 w-48 rounded-full bg-white/10 blur-3xl" />

          <div className="relative z-10 flex h-full flex-col">
            <Wordmark size="md" tone="light" tagline={FULL_APP_NAME} />

            <h1 className="mt-10 text-4xl font-bold leading-[1.15] tracking-tight">
              Master the CSS NC II
              <br />
              <span className="text-white/90">Core Competencies.</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80">
              Your comprehensive reviewer for Computer Systems Servicing.
              Track your progress through Install, Configure, Setup, and Maintain modules
              aligned with the latest TESDA Training Regulations.
            </p>

            <div className="mt-10 space-y-3">
              {features.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-xl bg-white/[0.12] px-4 py-3 backdrop-blur-sm transition-all duration-300 hover:bg-white/[0.18]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/30">
                    {f.icon}
                  </span>
                  <span className="text-sm font-medium">{f.text}</span>
                </div>
              ))}
            </div>

            <div className="mt-auto pt-10 text-xs text-white/60">
              {FULL_APP_NAME}
            </div>
          </div>
        </aside>

        {/* Right panel - Form */}
        <section className="p-4 sm:p-8 lg:p-10">
          <div className="text-center lg:text-left">
            <Wordmark
              size="md"
              align="center"
              tagline={FULL_APP_NAME}
              className="mx-auto lg:mx-0 lg:items-start lg:text-left"
            />
            <h2 className="mt-3 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:mt-4 sm:text-3xl">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:mt-2 sm:text-sm">
              {mode === 'login'
                ? 'Sign in to access your NCII modules, lessons, and competency assessments.'
                : 'Get started with your learning journey today.'}
            </p>
          </div>

          {/* Mode toggle */}
          <div className="mt-4 flex gap-1 rounded-xl bg-slate-100/80 p-1 dark:bg-slate-800/80 sm:mt-6">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/50 dark:bg-slate-700 dark:text-slate-100 dark:ring-slate-600/50'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/50 dark:bg-slate-700 dark:text-slate-100 dark:ring-slate-600/50'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Sign up
            </button>
          </div>

          <form onSubmit={submit} className="mt-4 space-y-3 sm:mt-6 sm:space-y-4">
            {mode === 'signup' ? (
              <label className="block animate-fade-in-up">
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
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-10"
                  placeholder="student@example.com"
                  autoComplete="email"
                  required
                />
                <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                </svg>
              </div>
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="field-label mb-0">Password</span>
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={forgot}
                    disabled={busy}
                    className="text-xs font-semibold text-sky-600 transition-colors hover:text-sky-700 disabled:opacity-60 dark:text-sky-400 dark:hover:text-sky-300"
                  >
                    Forgot password?
                  </button>
                ) : null}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-10 pr-10"
                  placeholder="••••••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                />
                <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-300"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
            </label>

            <button disabled={busy} className="btn-primary w-full py-3">
              {busy ? (
                <span className="flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Please wait…
                </span>
              ) : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>

            <div className="relative flex items-center py-2">
              <div className="flex-1 border-t border-slate-200/80 dark:border-slate-700/80" />
              <span className="px-4 text-xs font-medium text-slate-400 dark:text-slate-500">or continue with</span>
              <div className="flex-1 border-t border-slate-200/80 dark:border-slate-700/80" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={google}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 hover:shadow-sm active:scale-[0.98] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700"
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

          <div className="mt-5 text-center text-[10px] leading-relaxed text-slate-400 dark:text-slate-500 sm:mt-8 sm:text-[11px] lg:text-left">
            ACSS-R is a learning support app for {FULL_APP_NAME} and is not an official TESDA system.
          </div>
        </section>
      </div>
    </div>
  );
}
