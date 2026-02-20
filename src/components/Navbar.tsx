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
        'border-b border-slate-200/50 bg-white/80 backdrop-blur-2xl backdrop-saturate-150',
        'dark:border-slate-800/50 dark:bg-slate-950/80'
      )}
    >
      <div className="page-container flex items-center justify-between gap-2 py-2 sm:gap-3 sm:py-3">
        <div className="flex items-center gap-2">
          <button
            className="-ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-all duration-200 active:bg-sky-100 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-300 dark:active:bg-sky-950/60 dark:hover:bg-sky-950/40 dark:hover:text-sky-300 sm:h-10 sm:w-10 sm:rounded-xl md:hidden"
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
              className="btn-soft hidden h-9 px-2.5 py-0 text-xs sm:inline-flex sm:h-auto sm:px-3.5 sm:py-2 sm:text-sm"
              aria-label={inAdminView ? 'Switch to user dashboard' : 'Switch to admin dashboard'}
            >
              {inAdminView ? (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                  Dashboard
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  Admin
                </>
              )}
            </button>
          ) : null}

          <button
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-all duration-200 hover:bg-slate-100 hover:text-slate-700 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 sm:h-auto sm:w-auto sm:gap-2 sm:px-3.5 sm:py-2"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
            <span className="hidden text-sm font-medium sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((p) => !p)}
                className={clsx(
                  'inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-xs font-bold transition-all duration-200 md:pr-3',
                  'bg-slate-100/80 text-slate-700 ring-1 ring-slate-200/60 hover:bg-slate-200/80 hover:ring-slate-300/60',
                  'dark:bg-slate-800/80 dark:text-slate-200 dark:ring-slate-700/60 dark:hover:bg-slate-700/80',
                  menuOpen && 'ring-sky-300 dark:ring-sky-700'
                )}
                aria-label="User menu"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-cyan-500 text-xs font-bold text-white shadow-sm shadow-sky-900/20">
                  {initials}
                </span>
                <span className="hidden max-w-[11rem] truncate text-xs font-semibold sm:inline">
                  {profile?.displayName ?? user.email}
                </span>
                <svg className={clsx('hidden h-3 w-3 text-slate-400 transition-transform duration-200 sm:block', menuOpen && 'rotate-180')} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>
              </button>

              {menuOpen ? (
                <div className="surface-card animate-scale-in absolute right-0 top-full mt-2 w-72 overflow-hidden p-1.5">
                  {/* User info */}
                  <div className="px-3 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-cyan-500 text-sm font-bold text-white shadow-sm">
                        {initials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {profile?.displayName ?? 'Student'}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                          {user.email}
                        </div>
                      </div>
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
                      {inAdminView ? 'Switch to Dashboard' : 'Admin Dashboard'}
                    </button>
                  ) : null}

                  {/* Change Password */}
                  <button
                    onClick={handleChangePassword}
                    className="mt-0.5 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Send Password Reset
                  </button>

                  <div className="mx-2 my-1 border-t border-slate-100 dark:border-slate-800/80" />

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
                    Sign out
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
