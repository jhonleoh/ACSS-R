import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="surface-card w-full max-w-xl p-8 text-center sm:p-10">
        <div className="text-8xl font-bold text-sky-600/15 dark:text-sky-400/15">404</div>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">Page not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          The page you requested does not exist or has been moved.
        </p>
        <Link
          to="/dashboard"
          className="btn-primary mt-6"
        >
          ← Go to dashboard
        </Link>
      </div>
    </div>
  );
}
