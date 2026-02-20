import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../contexts/ToastContext';
import clsx from 'clsx';
import { CheckIcon, XIcon, InfoIcon } from './Icons';

function ToastItem({ t, onRemove }: { t: { id: string; message: string; type?: 'info' | 'success' | 'error' }; onRemove: (id: string) => void }) {
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remainingRef = useRef(3500);
  const startTimeRef = useRef(Date.now());

  const startTimer = useCallback(() => {
    startTimeRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      onRemove(t.id);
    }, remainingRef.current);
  }, [t.id, onRemove]);

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    remainingRef.current -= Date.now() - startTimeRef.current;
    if (remainingRef.current < 0) remainingRef.current = 0;
  }, []);

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [startTimer]);

  const handleMouseEnter = () => {
    setPaused(true);
    pauseTimer();
  };

  const handleMouseLeave = () => {
    setPaused(false);
    startTimer();
  };

  const handleFocus = () => {
    setPaused(true);
    pauseTimer();
  };

  const handleBlur = () => {
    setPaused(false);
    startTimer();
  };

  return (
    <button
      onClick={() => onRemove(t.id)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={clsx(
        'animate-slide-down rounded-xl px-4 py-3.5 text-left shadow-lg backdrop-blur-lg transition-all duration-200 active:scale-[0.98]',
        'bg-white/95 ring-1 dark:bg-slate-900/95',
        t.type === 'success' && 'ring-emerald-200/80 shadow-emerald-100/40 dark:ring-emerald-800/40 dark:shadow-emerald-900/20',
        t.type === 'error' && 'ring-rose-200/80 shadow-rose-100/40 dark:ring-rose-800/40 dark:shadow-rose-900/20',
        t.type === 'info' && 'ring-sky-200/80 shadow-sky-100/40 dark:ring-sky-700/40 dark:shadow-sky-950/30'
      )}
      aria-label="Dismiss notification"
    >
      <div className="flex items-start gap-3">
        <div className={clsx(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          t.type === 'success' && 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400',
          t.type === 'error' && 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400',
          t.type === 'info' && 'bg-sky-100 text-sky-600 dark:bg-sky-900/40 dark:text-sky-400'
        )}>
          {t.type === 'success' && <CheckIcon className="h-4 w-4" />}
          {t.type === 'error' && <XIcon className="h-4 w-4" />}
          {t.type === 'info' && <InfoIcon className="h-4 w-4" />}
        </div>
        <div className="flex-1">
          <div className="text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100">{t.message}</div>
          <div className="mt-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">Tap to dismiss</div>
        </div>
      </div>
    </button>
  );
}

export default function ToastList() {
  const { toasts, remove } = useToast();

  return (
    <div
      className="fixed bottom-3 left-3 right-3 z-50 flex flex-col gap-2.5 sm:bottom-auto sm:left-auto sm:right-4 sm:top-4 sm:w-[min(92vw,400px)]"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} onRemove={remove} />
      ))}
    </div>
  );
}
