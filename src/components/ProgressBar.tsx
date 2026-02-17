import React from 'react';
import { clamp } from '../lib/utils';

export default function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = clamp(value, 0, 100);
  return (
    <div>
      {label ? <div className="mb-1 text-xs text-slate-500 dark:text-slate-400">{label}</div> : null}
      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className="h-2 rounded-full bg-slate-900 dark:bg-slate-100"
          style={{ width: `${v}%` }}
          aria-label="Progress"
        />
      </div>
      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{v}%</div>
    </div>
  );
}
