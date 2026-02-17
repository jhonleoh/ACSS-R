import React from 'react';

export default function LoadingSpinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-8">
      <div
        className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900 dark:border-slate-700 dark:border-t-slate-100"
        aria-hidden="true"
      />
      <div className="text-sm text-slate-600 dark:text-slate-300">{label ?? 'Loading…'}</div>
    </div>
  );
}
