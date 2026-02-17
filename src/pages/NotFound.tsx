import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 px-4 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/20">
      <div className="w-full max-w-md text-center">
        <div className="text-8xl font-bold text-indigo-600/15 dark:text-indigo-400/15">404</div>
        <h1 className="mt-2 text-2xl font-bold text-slate-800 dark:text-slate-100">Page not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          The page you requested does not exist or has been moved.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-indigo-700 active:bg-indigo-800 dark:bg-indigo-500 dark:hover:bg-indigo-600"
        >
          ← Go to dashboard
        </Link>
      </div>
    </div>
  );
}
