import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50/50 px-4 dark:bg-slate-950">
      <div className="w-full max-w-md text-center">
        <div className="text-7xl font-bold text-indigo-600/20 dark:text-indigo-400/20">404</div>
        <div className="mt-4 text-xl font-bold text-slate-800 dark:text-slate-100">Page not found</div>
        <div className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          The page you requested does not exist or has been moved.
        </div>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
        >
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
