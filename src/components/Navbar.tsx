import React from 'react';
import clsx from 'clsx';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { MenuIcon, MoonIcon, SunIcon } from './Icons';

export default function Navbar({ onMenu }: { onMenu?: () => void }) {
  const { user, profile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header
      className={clsx(
        'sticky top-0 z-40 border-b',
        'border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70'
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            className="-ml-2 inline-flex items-center justify-center rounded-md p-2 hover:bg-slate-100 dark:hover:bg-slate-900 md:hidden"
            onClick={onMenu}
            aria-label="Open navigation"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <div className="font-semibold tracking-tight">ACSS-R</div>
          <div className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">
            Assessment and Competency Support System – Reviewer
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <div className="text-sm">
                <span className="text-slate-500 dark:text-slate-400">Hi,</span>{' '}
                <span className="font-medium">{profile?.displayName ?? user.email}</span>
              </div>
              <button
                onClick={logout}
                className="rounded-md border px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
              >
                Logout
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
