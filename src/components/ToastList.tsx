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
            'rounded-lg border px-4 py-3 text-left shadow-sm transition',
            'bg-white/95 dark:bg-slate-900/95',
            'border-slate-200 dark:border-slate-800',
            t.type === 'success' && 'border-emerald-300 dark:border-emerald-800',
            t.type === 'error' && 'border-rose-300 dark:border-rose-800'
          )}
          aria-label="Dismiss notification"
        >
          <div className="text-sm">{t.message}</div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Tap to dismiss</div>
        </button>
      ))}
    </div>
  );
}
