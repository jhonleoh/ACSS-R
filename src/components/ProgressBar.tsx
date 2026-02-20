import React from 'react';
import { clamp } from '../lib/utils';

export default function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = clamp(value, 0, 100);
  return (
    <div>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between sm:mb-2.5">
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 sm:text-xs">{label}</span>
          <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 sm:text-xs">{v}%</span>
        </div>
      ) : null}
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70 ring-1 ring-slate-200/50 dark:bg-slate-700/70 dark:ring-slate-700/50 sm:h-3">
        <div
          className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 transition-all duration-700 ease-out dark:from-sky-400 dark:to-cyan-400"
          style={{ width: `${v}%` }}
          role="progressbar"
          aria-valuenow={v}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={label ?? 'Progress'}
        />
      </div>
    </div>
  );
}
