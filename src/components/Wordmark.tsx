import React from 'react';
import clsx from 'clsx';

export const FULL_APP_NAME = 'Android-based Computer Systems Servicing NCII';

type WordmarkSize = 'sm' | 'md' | 'lg';
type WordmarkTone = 'brand' | 'light' | 'dark';

const titleSizeClass: Record<WordmarkSize, string> = {
  sm: 'text-[0.88rem] tracking-[0.18em] sm:text-[0.96rem]',
  md: 'text-[1.02rem] tracking-[0.2em] sm:text-[1.2rem]',
  lg: 'text-3xl tracking-[0.15em] sm:text-4xl',
};

const subtitleSizeClass: Record<WordmarkSize, string> = {
  sm: 'text-[9px]',
  md: 'text-[10px]',
  lg: 'text-[11px] sm:text-xs',
};

const titleToneClass: Record<WordmarkTone, string> = {
  brand: 'wordmark-text',
  light: 'text-white',
  dark: 'text-slate-900 dark:text-slate-100',
};

const subtitleToneClass: Record<WordmarkTone, string> = {
  brand: 'wordmark-subtitle',
  light: 'text-white/75',
  dark: 'text-slate-500 dark:text-slate-400',
};

export default function Wordmark({
  name = 'ACSS-R',
  tagline,
  taglineClassName,
  size = 'md',
  tone = 'brand',
  align = 'left',
  className,
}: {
  name?: string;
  tagline?: string;
  taglineClassName?: string;
  size?: WordmarkSize;
  tone?: WordmarkTone;
  align?: 'left' | 'center';
  className?: string;
}) {
  return (
    <div
      className={clsx(
        'flex flex-col',
        align === 'center' ? 'items-center text-center' : 'items-start text-left',
        className
      )}
    >
      <span
        className={clsx(
          'leading-none font-semibold uppercase [font-family:var(--font-wordmark)]',
          titleSizeClass[size],
          titleToneClass[tone]
        )}
      >
        {name}
      </span>
      {tagline ? (
        <span
          className={clsx(
            'mt-1.5 max-w-[42ch] font-medium leading-tight tracking-[0.03em]',
            subtitleSizeClass[size],
            subtitleToneClass[tone],
            taglineClassName
          )}
        >
          {tagline}
        </span>
      ) : null}
    </div>
  );
}
