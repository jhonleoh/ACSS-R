import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { MenuIcon, MoonIcon, SunIcon } from './Icons';

export default function Navbar({ onMenu }: { onMenu?: () => void }) {
  const { user, profile, logout, resetPassword } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { push } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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
        'bg-white/80 backdrop-blur-md shadow-sm shadow-slate-200/60 dark:bg-slate-950/80 dark:shadow-slate-900/40'
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            className="-ml-2 inline-flex items-center justify-center rounded-xl p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-300 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-400 md:hidden"
            onClick={onMenu}
            aria-label="Open navigation"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <div className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">ACSS-R</div>
          <div className="hidden text-xs font-medium text-slate-400 dark:text-slate-500 sm:block">
            Assessment and Competency Support System – Reviewer
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-300 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-400"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((p) => !p)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600 transition-colors hover:bg-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-400 dark:hover:bg-indigo-900/60"
                aria-label="User menu"
              >
                {initials}
              </button>

              {menuOpen ? (
                <div className="absolute right-0 top-full mt-2 w-64 overflow-hidden rounded-2xl bg-white p-1 shadow-xl shadow-slate-200/60 ring-1 ring-slate-100 dark:bg-slate-900 dark:shadow-slate-900/40 dark:ring-slate-800">
                  {/* User info */}
                  <div className="px-3 py-3">
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {profile?.displayName ?? 'Student'}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                      {user.email}
                    </div>
                  </div>

                  <div className="mx-2 border-t border-slate-100 dark:border-slate-800" />

                  {/* Change Password */}
                  <button
                    onClick={handleChangePassword}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Change Password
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
