import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { MenuIcon, MoonIcon, SunIcon } from './Icons';
import Wordmark, { FULL_APP_NAME } from './Wordmark';

export default function Navbar({ onMenu }: { onMenu?: () => void }) {
  const { user, profile, logout, resetPassword, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { push } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const inAdminView = location.pathname.startsWith('/admin');

  // Close dropdown on outside click
  useEffect(() => {
    if (!menuOpen) return;
    function handle(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, [menuOpen]);

  const initials = (profile?.displayName ?? user?.email ?? '?')
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const handleChangePassword = async () => {
    const email = user?.email;
    if (!email) {
      push('No email associated with this account.', 'error');
      return;
    }
    try {
      await resetPassword(email);
      push('Password reset email sent! Check your inbox.', 'success');
    } catch {
      push('Could not send reset email. Try again later.', 'error');
    }
    setMenuOpen(false);
  };

  return (
    <header
      className={clsx(
        'sticky top-0 z-40',
        'border-b border-slate-200/60 bg-white/75 backdrop-blur-2xl dark:border-slate-800/60 dark:bg-slate-950/70'
      )}
    >
      <div className="page-container flex items-center justify-between gap-3 py-2.5 sm:py-3">
        <div className="flex items-center gap-2">
          <button
            className="-ml-1 inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors active:bg-sky-100 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-300 dark:active:bg-sky-950/60 dark:hover:bg-sky-950/40 dark:hover:text-sky-300 md:hidden"
            onClick={onMenu}
            aria-label="Open navigation"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <Wordmark size="sm" tagline={FULL_APP_NAME} taglineClassName="hidden sm:block" />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {user && isAdmin ? (
            <button
              onClick={() => navigate(inAdminView ? '/dashboard' : '/admin')}
              className="btn-soft hidden h-9 px-2.5 py-0 text-xs sm:inline-flex sm:h-auto sm:px-3.5 sm:py-2.5 sm:text-sm"
              aria-label={inAdminView ? 'Switch to user dashboard' : 'Switch to admin dashboard'}
            >
              {inAdminView ? 'User Dashboard' : 'Admin Dashboard'}
            </button>
          ) : null}

          <button
            onClick={toggleTheme}
            className="btn-soft h-9 w-9 px-0 py-0 text-slate-500 sm:h-auto sm:w-auto sm:px-3.5 sm:py-2.5"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
            <span className="hidden text-sm sm:inline">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((p) => !p)}
                className="inline-flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-1 pr-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200/80 transition-all hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 md:pr-3"
                aria-label="User menu"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-cyan-500 text-xs font-bold text-white shadow-sm shadow-sky-900/25">
                  {initials}
                </span>
                <span className="hidden max-w-[11rem] truncate text-xs font-semibold sm:inline">
                  {profile?.displayName ?? user.email}
                </span>
              </button>

              {menuOpen ? (
                <div className="surface-card animate-fade-in absolute right-0 top-full mt-2 w-72 overflow-hidden p-1.5">
                  {/* User info */}
                  <div className="px-3 py-3.5">
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {profile?.displayName ?? 'Student'}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                      {user.email}
                    </div>
                  </div>

                  <div className="mx-2 border-t border-slate-100 dark:border-slate-800/80" />

                  {isAdmin ? (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        navigate(inAdminView ? '/dashboard' : '/admin');
                      }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-sky-700 transition-colors hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-900/25"
                    >
                      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                        <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                        <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
                        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                        <rect x="8" y="8" width="8" height="8" rx="1" />
                      </svg>
                      {inAdminView ? 'Switch to User Dashboard' : 'Switch to Admin Dashboard'}
                    </button>
                  ) : null}

                  {/* Change Password */}
                  <button
                    onClick={handleChangePassword}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Send Password Reset
                  </button>

                  {/* Logout */}
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    Logout
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
