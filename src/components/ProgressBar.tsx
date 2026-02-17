import React from 'react';
import { clamp } from '../lib/utils';

export default function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = clamp(value, 0, 100);
  return (
    <div>
      {label ? (
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">{v}%</span>
        </div>
      ) : null}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700/70">
        <div
          className="h-2.5 rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 transition-all duration-700 ease-out dark:from-sky-400 dark:to-cyan-300"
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
