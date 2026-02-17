import React from 'react';
import { clamp } from '../lib/utils';

export default function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = clamp(value, 0, 100);
  return (
    <div>
      {label ? <div className="mb-1 text-xs text-slate-500 dark:text-slate-400">{label}</div> : null}
      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-2.5 rounded-full bg-gradient-to-r from-indigo-500 to-indigo-600 transition-all duration-500 dark:from-indigo-400 dark:to-indigo-500"
          style={{ width: `${v}%` }}
          aria-label="Progress"
        />
      </div>
      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{v}%</div>
    </div>
  );
}
