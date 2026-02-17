import React from 'react';
import { useToast } from '../contexts/ToastContext';
import clsx from 'clsx';
import { CheckIcon, XIcon, InfoIcon } from './Icons';

export default function ToastList() {
  const { toasts, remove } = useToast();

  return (
    <div className="fixed bottom-3 left-3 right-3 z-50 flex flex-col gap-2 sm:bottom-auto sm:left-auto sm:right-4 sm:top-4 sm:w-[min(92vw,400px)]">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => remove(t.id)}
          className={clsx(
            'animate-slide-up rounded-xl px-4 py-3 text-left shadow-lg backdrop-blur-lg transition-all active:scale-[0.98]',
            'bg-white/95 dark:bg-slate-900/95',
            t.type === 'success' && 'border border-emerald-200 shadow-emerald-100/40 dark:border-emerald-800/40 dark:shadow-emerald-900/20',
            t.type === 'error' && 'border border-rose-200 shadow-rose-100/40 dark:border-rose-800/40 dark:shadow-rose-900/20',
            t.type === 'info' && 'border border-slate-200 shadow-slate-100/40 dark:border-slate-700/40 dark:shadow-slate-900/20'
          )}
          aria-label="Dismiss notification"
        >
          <div className="flex items-start gap-2">
            {t.type === 'success' && <CheckIcon className="mt-0.5 h-4 w-4 text-emerald-500" />}
            {t.type === 'error' && <XIcon className="mt-0.5 h-4 w-4 text-rose-500" />}
            {t.type === 'info' && <InfoIcon className="mt-0.5 h-4 w-4 text-indigo-500" />}
            <div className="flex-1">
              <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{t.message}</div>
              <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">Tap to dismiss</div>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
