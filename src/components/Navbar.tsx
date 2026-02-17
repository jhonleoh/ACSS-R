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
            <div className="hidden items-center gap-2 sm:flex">
              <div className="text-sm">
                <span className="text-slate-500 dark:text-slate-400">Hi,</span>{' '}
                <span className="font-medium">{profile?.displayName ?? user.email}</span>
              </div>
              <button
                onClick={logout}
                className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-950/40 dark:hover:text-red-400"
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
