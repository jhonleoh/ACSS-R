import React from 'react';
import clsx from 'clsx';
import Wordmark, { FULL_APP_NAME } from './Wordmark';

export default function LoadingSpinner({ label, fullScreen = false }: { label?: string; fullScreen?: boolean }) {
  return (
    <div
      className={clsx(
        'relative isolate flex items-center justify-center overflow-hidden px-4 py-8',
        fullScreen ? 'min-h-dvh' : 'min-h-[55vh] sm:min-h-[60vh]'
      )}
      role="status"
      aria-live="polite"
      aria-label={label ?? 'Loading'}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_16%,rgba(14,165,233,0.22),transparent_44%),radial-gradient(circle_at_82%_78%,rgba(20,184,166,0.2),transparent_42%)] dark:bg-[radial-gradient(circle_at_18%_16%,rgba(56,189,248,0.2),transparent_46%),radial-gradient(circle_at_82%_78%,rgba(45,212,191,0.2),transparent_44%)]"
        aria-hidden="true"
      />

      <div className="surface-card relative w-full max-w-md animate-fade-in p-6 text-center sm:p-8">
        <Wordmark
          size="md"
          align="center"
          tagline={FULL_APP_NAME}
          className="mx-auto items-center"
        />

        <div className="mt-6 flex justify-center" aria-hidden="true">
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-teal-500 shadow-lg shadow-sky-500/30 ring-1 ring-white/60 dark:ring-slate-700/60">
            <div className="absolute inset-2 rounded-full border border-white/35" />
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/35 border-t-white" />
          </div>
        </div>

        <p className="mt-5 text-sm font-semibold text-slate-700 dark:text-slate-200">
          {label ?? 'Loading…'}
        </p>

        <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 animate-bounce rounded-full bg-sky-500 [animation-delay:-0.2s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-cyan-500 [animation-delay:-0.1s]" />
          <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500" />
        </div>
      </div>
    </div>
  );
}
