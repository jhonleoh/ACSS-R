import React from 'react';
import clsx from 'clsx';

export default function MiniStatCard({
  color,
  icon,
  label,
  value,
  sub,
}: {
  color: 'sky' | 'cyan' | 'emerald';
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  const colorMap = {
    sky: 'bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400',
    cyan: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-950/50 dark:text-cyan-400',
    emerald: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
  };

  return (
    <div className="surface-card !p-3 sm:!p-4">
      <div className="flex items-center gap-2">
        <div className={clsx('flex h-7 w-7 items-center justify-center rounded-lg sm:h-8 sm:w-8', colorMap[color])} aria-hidden="true">
          {icon}
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 sm:text-xs">{label}</span>
      </div>
      <div className="mt-2">
        <div className="text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">{value}</div>
        <div className="text-[10px] text-slate-400 dark:text-slate-500 sm:text-xs">{sub}</div>
      </div>
    </div>
  );
}
