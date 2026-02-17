import React from 'react';
import clsx from 'clsx';
import type { QuizQuestion } from '../lib/types';

export default function QuizQuestionCard({
  index,
  question,
  value,
  onChange,
  disabled,
}: {
  index: number;
  question: QuizQuestion;
  value: number | null;
  onChange: (selectedIndex: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm font-semibold">Q{index + 1}</div>
        <div className="text-sm text-slate-700 dark:text-slate-200">{question.q_text}</div>
      </div>

      <div className="mt-3 grid gap-2">
        {question.options.map((opt, i) => {
          const selected = value === i;
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => onChange(i)}
              className={clsx(
                'w-full rounded-lg border px-3 py-3 text-left text-sm',
                'transition hover:bg-slate-50 dark:hover:bg-slate-900',
                'border-slate-200 dark:border-slate-800',
                selected && 'bg-slate-100 dark:bg-slate-900'
              )}
            >
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-300 text-xs dark:border-slate-700">
                {String.fromCharCode(65 + i)}
              </span>
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}
