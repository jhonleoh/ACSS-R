import React from 'react';
import { useToast } from '../contexts/ToastContext';
import clsx from 'clsx';

export default function ToastList() {
  const { toasts, remove } = useToast();

  return (
    <div className="fixed right-3 top-3 z-50 flex w-[min(92vw,420px)] flex-col gap-2">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => remove(t.id)}
          className={clsx(
            'rounded-xl px-4 py-3.5 text-left shadow-xl backdrop-blur-md transition-all',
            'bg-white/90 dark:bg-slate-900/90',
            t.type === 'success' && 'shadow-emerald-200/40 ring-1 ring-emerald-200 dark:shadow-emerald-900/20 dark:ring-emerald-800',
            t.type === 'error' && 'shadow-rose-200/40 ring-1 ring-rose-200 dark:shadow-rose-900/20 dark:ring-rose-800',
            t.type === 'info' && 'shadow-slate-200/60 ring-1 ring-slate-200 dark:shadow-slate-900/20 dark:ring-slate-700'
          )}
          aria-label="Dismiss notification"
        >
          <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{t.message}</div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">Tap to dismiss</div>
        </button>
      ))}
    </div>
  );
}
