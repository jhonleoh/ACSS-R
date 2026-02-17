import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="text-xl font-semibold">Page not found</div>
          <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            The page you requested does not exist.
          </div>
          <Link
            to="/dashboard"
            className="mt-4 inline-flex rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white dark:bg-slate-100 dark:text-slate-950"
          >
            Go to dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
