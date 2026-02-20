import React from 'react';

export default function LoadingSpinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12">
      <div
        className="h-5 w-5 animate-spin rounded-full border-2 border-sky-200 border-t-sky-600 dark:border-sky-800 dark:border-t-sky-300"
        aria-hidden="true"
      />
      <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">{label ?? 'Loading…'}</div>
    </div>
  );
}
