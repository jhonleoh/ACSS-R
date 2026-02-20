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
    <div className="surface-card animate-fade-in-up p-3 sm:p-5">
      <div className="flex items-start gap-2 sm:gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-100 to-cyan-100 text-[10px] font-bold text-sky-700 shadow-sm dark:from-sky-950/50 dark:to-cyan-950/50 dark:text-sky-400 sm:h-9 sm:w-9 sm:rounded-xl sm:text-xs">
          {index + 1}
        </span>
        <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 sm:text-sm">{question.q_text}</div>
      </div>

      <div role="radiogroup" aria-label={`Question ${index + 1} options`} className="mt-2.5 grid gap-1.5 sm:mt-4 sm:gap-2.5">
        {question.options.map((opt, i) => {
          const selected = value === i;
          const userSelected = feedback?.userIndex === i;
          const correct = feedback?.correctIndex === i;
          const wrongSelection = isReview && userSelected && !correct;

          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Option ${String.fromCharCode(65 + i)}: ${opt}`}
              disabled={disabled || isReview}
              onClick={() => onChange(i)}
              className={clsx(
                'group w-full rounded-lg px-2.5 py-2 text-left text-xs transition-all duration-200 sm:rounded-xl sm:px-4 sm:py-3.5 sm:text-sm',
                !isReview && !selected && 'bg-slate-50/80 ring-1 ring-slate-200/50 hover:bg-sky-50/60 hover:ring-sky-200/60 hover:shadow-sm active:scale-[0.99] active:bg-sky-50 dark:bg-slate-800/50 dark:ring-slate-700/50 dark:hover:bg-sky-950/20 dark:hover:ring-sky-800/40',
                !isReview && selected && 'bg-sky-50/80 ring-2 ring-sky-500/80 shadow-sm dark:bg-sky-950/30 dark:ring-sky-400/80',
                correct && 'bg-emerald-50/80 ring-2 ring-emerald-500/80 shadow-sm shadow-emerald-100/50 dark:bg-emerald-950/30 dark:ring-emerald-400/80 dark:shadow-emerald-900/20',
                wrongSelection && 'bg-rose-50/80 ring-2 ring-rose-400/80 shadow-sm shadow-rose-100/50 dark:bg-rose-950/30 dark:ring-rose-400/80 dark:shadow-rose-900/20'
              )}
            >
              <div className="flex items-center gap-2 sm:gap-3">
                <span
                  className={clsx(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold transition-all duration-200 sm:h-7 sm:w-7 sm:rounded-lg sm:text-xs',
                    !isReview && !selected && 'bg-slate-200/70 text-slate-500 group-hover:bg-sky-200/70 group-hover:text-sky-700 dark:bg-slate-700 dark:text-slate-400 dark:group-hover:bg-sky-900/50 dark:group-hover:text-sky-300',
                    !isReview && selected && 'bg-sky-500 text-white shadow-sm dark:bg-sky-500',
                    correct && 'bg-emerald-500 text-white shadow-sm',
                    wrongSelection && 'bg-rose-400 text-white shadow-sm'
                  )}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="flex-1 align-middle leading-snug">{opt}</span>

                {isReview && (userSelected || correct) ? (
                  <span className="ml-auto flex items-center gap-1">
                    {userSelected && !correct ? (
                      <span className="rounded-full bg-rose-100 px-1.5 py-0 text-[8px] font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 sm:px-2 sm:py-0.5 sm:text-[10px]">Your answer</span>
                    ) : null}
                    {correct ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0 text-[8px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 sm:gap-1 sm:px-2 sm:py-0.5 sm:text-[10px]">
                        <CheckIcon className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> Correct
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
