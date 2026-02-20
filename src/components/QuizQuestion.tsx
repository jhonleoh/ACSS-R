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
    <div className="surface-card animate-fade-in-up p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 to-cyan-100 text-xs font-bold text-sky-700 shadow-sm dark:from-sky-950/50 dark:to-cyan-950/50 dark:text-sky-400">
          {index + 1}
        </span>
        <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{question.q_text}</div>
      </div>

      <div className="mt-4 grid gap-2.5">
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
                'group w-full rounded-xl px-4 py-3.5 text-left text-sm transition-all duration-200',
                !isReview && !selected && 'bg-slate-50/80 ring-1 ring-slate-200/50 hover:bg-sky-50/60 hover:ring-sky-200/60 hover:shadow-sm active:scale-[0.99] active:bg-sky-50 dark:bg-slate-800/50 dark:ring-slate-700/50 dark:hover:bg-sky-950/20 dark:hover:ring-sky-800/40',
                !isReview && selected && 'bg-sky-50/80 ring-2 ring-sky-500/80 shadow-sm dark:bg-sky-950/30 dark:ring-sky-400/80',
                correct && 'bg-emerald-50/80 ring-2 ring-emerald-500/80 shadow-sm shadow-emerald-100/50 dark:bg-emerald-950/30 dark:ring-emerald-400/80 dark:shadow-emerald-900/20',
                wrongSelection && 'bg-rose-50/80 ring-2 ring-rose-400/80 shadow-sm shadow-rose-100/50 dark:bg-rose-950/30 dark:ring-rose-400/80 dark:shadow-rose-900/20'
              )}
            >
              <div className="flex items-center gap-3">
                <span
                  className={clsx(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-all duration-200',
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
                  <span className="ml-auto flex items-center gap-1.5">
                    {userSelected && !correct ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">Your answer</span>
                    ) : null}
                    {correct ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                        <CheckIcon className="h-3 w-3" /> Correct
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
