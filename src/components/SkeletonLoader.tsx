import type { HTMLAttributes } from 'react';
import clsx from 'clsx';

export default function SkeletonLoader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx('animate-pulse rounded bg-slate-200 dark:bg-slate-800', className)} {...props} />;
}
