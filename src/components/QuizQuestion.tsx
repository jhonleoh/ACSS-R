import React from 'react';
import clsx from 'clsx';
import type { QuizQuestion } from '../lib/types';
import { CheckIcon } from './Icons';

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
    <div className="animate-fade-in rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800/60 dark:bg-slate-900 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
          {index + 1}
        </span>
        <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{question.q_text}</div>
      </div>

      <div className="mt-4 grid gap-2">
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
                'w-full rounded-xl px-4 py-3 text-left text-sm transition-all active:scale-[0.99]',
                !isReview && !selected && 'bg-slate-50 hover:bg-indigo-50/60 hover:shadow-sm active:bg-indigo-50 dark:bg-slate-800/50 dark:hover:bg-indigo-950/20',
                !isReview && selected && 'bg-indigo-50 ring-2 ring-indigo-500 dark:bg-indigo-950/30 dark:ring-indigo-400',
                correct && 'bg-emerald-50 ring-2 ring-emerald-500 dark:bg-emerald-950/30 dark:ring-emerald-400',
                wrongSelection && 'bg-rose-50 ring-2 ring-rose-400 dark:bg-rose-950/30 dark:ring-rose-400'
              )}
            >
              <span
                className={clsx(
                  'mr-2.5 inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-semibold',
                  !isReview && !selected && 'bg-slate-200/70 text-slate-500 dark:bg-slate-700 dark:text-slate-400',
                  !isReview && selected && 'bg-indigo-500 text-white dark:bg-indigo-500',
                  correct && 'bg-emerald-500 text-white',
                  wrongSelection && 'bg-rose-400 text-white'
                )}
              >
                {String.fromCharCode(65 + i)}
              </span>
              {opt}

              {isReview && userSelected ? (
                <span className="ml-2 text-xs font-medium text-slate-500 dark:text-slate-400">Your answer</span>
              ) : null}
              {isReview && correct ? (
                <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400"><CheckIcon className="h-3.5 w-3.5" /> Correct</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
