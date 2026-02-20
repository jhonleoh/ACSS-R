import React from 'react';
import clsx from 'clsx';

export default function LoadingSpinner({ label, fullScreen = false }: { label?: string; fullScreen?: boolean }) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center gap-4 px-4',
        fullScreen ? 'min-h-dvh' : 'min-h-[50vh]'
      )}
      role="status"
      aria-live="polite"
      aria-label={label ?? 'Loading'}
    >
      {/* Single clean spinner */}
      <div className="relative h-10 w-10" aria-hidden="true">
        <div className="absolute inset-0 rounded-full border-[3px] border-slate-200 dark:border-slate-700/60" />
        <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-sky-500 dark:border-t-sky-400" />
      </div>

      {label && (
        <p className="animate-fade-in text-sm font-medium text-slate-500 dark:text-slate-400">
          {label}
        </p>
      )}

      <span className="sr-only">{label ?? 'Loading…'}</span>
    </div>
  );
}
