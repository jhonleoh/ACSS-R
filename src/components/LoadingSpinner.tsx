import React from 'react';

export default function LoadingSpinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10">
      <div
        className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600 dark:border-indigo-800 dark:border-t-indigo-400"
        aria-hidden="true"
      />
      <div className="text-sm font-medium text-slate-500 dark:text-slate-400">{label ?? 'Loading…'}</div>
    </div>
  );
}
