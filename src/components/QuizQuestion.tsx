import React from 'react';
import clsx from 'clsx';
import type { QuizQuestion } from '../lib/types';

type Feedback = {
  correctIndex: number | null;
  userIndex: number | null;
};

export default function QuizQuestionCard({
  index,
  question,
  value,
  onChange,
  disabled,
  feedback,
}: {
  index: number;
  question: QuizQuestion;
  value: number | null;
  onChange: (selectedIndex: number) => void;
  disabled?: boolean;
  feedback?: Feedback;
}) {
  const isReview = Boolean(feedback);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm font-semibold">Q{index + 1}</div>
        <div className="text-sm text-slate-700 dark:text-slate-200">{question.q_text}</div>
      </div>

      <div className="mt-3 grid gap-2">
        {question.options.map((opt, i) => {
          const selected = value === i;
          const userSelected = feedback?.userIndex === i;
          const correct = feedback?.correctIndex === i;
          const wrongSelection = isReview && userSelected && !correct;

          return (
            <button
              key={i}
              type="button"
              disabled={disabled || isReview}
              onClick={() => onChange(i)}
              className={clsx(
                'w-full rounded-lg border px-3 py-3 text-left text-sm transition',
                'border-slate-200 dark:border-slate-800',
                !isReview && 'hover:bg-slate-50 dark:hover:bg-slate-900',
                !isReview && selected && 'bg-slate-100 dark:bg-slate-900',
                correct && 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30',
                wrongSelection && 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30'
              )}
            >
              <span
                className={clsx(
                  'mr-2 inline-flex h-6 w-6 items-center justify-center rounded-md border text-xs',
                  'border-slate-300 dark:border-slate-700',
                  correct && 'border-emerald-500 text-emerald-700 dark:border-emerald-500 dark:text-emerald-300',
                  wrongSelection && 'border-rose-500 text-rose-700 dark:border-rose-500 dark:text-rose-300'
                )}
              >
                {String.fromCharCode(65 + i)}
              </span>
              {opt}

              {isReview && userSelected ? (
                <span className="ml-2 text-xs font-medium text-slate-600 dark:text-slate-300">Your answer</span>
              ) : null}
              {isReview && correct ? (
                <span className="ml-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">Correct</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
