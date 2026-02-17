import React from 'react';
import clsx from 'clsx';
import type { CurriculumDoc } from '../lib/types';
import { LockIcon } from './Icons';

export type CocNavItem = {
  cocNumber: number;
  id: string; // doc id, e.g. coc_1
  data: CurriculumDoc;
};

export default function Sidebar({
  open,
  onClose,
  items,
  currentCoc,
  selectedCoc,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  items: CocNavItem[];
  currentCoc: number;
  selectedCoc: number;
  onSelect: (cocNumber: number) => void;
}) {
  const content = (
    <nav className="flex h-full flex-col">
      <div className="px-4 py-4">
        <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Competency Modules</div>
        <div className="mt-1.5 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          Complete each module sequentially to unlock the next.
        </div>
      </div>

      <div className="flex-1 overflow-auto px-3 pb-4">
        <ul className="space-y-1">
          {items.map((it, idx) => {
            const locked = it.cocNumber > currentCoc;
            const selected = it.cocNumber === selectedCoc;
            const completed = it.cocNumber < currentCoc;
            return (
              <li key={it.id}>
                <button
                  onClick={() => {
                    if (locked) return;
                    onSelect(it.cocNumber);
                    onClose();
                  }}
                  disabled={locked}
                  className={clsx(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left text-sm transition-all',
                    selected && 'bg-indigo-50 text-indigo-700 shadow-sm dark:bg-indigo-950/30 dark:text-indigo-300',
                    !selected && !locked && 'text-slate-700 hover:bg-slate-50 active:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/50 dark:active:bg-slate-800',
                    locked && 'cursor-not-allowed opacity-40'
                  )}
                >
                  {/* Status indicator */}
                  <div className={clsx(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                    completed && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400',
                    selected && !completed && 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400',
                    !selected && !completed && !locked && 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                    locked && 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                  )}>
                    {completed ? (
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    ) : (
                      it.cocNumber
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">COC {it.cocNumber}</div>
                    <div className="truncate text-xs text-slate-400 dark:text-slate-500">{it.data.title}</div>
                  </div>
                  {locked ? <LockIcon className="h-4 w-4 shrink-0 text-slate-400" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500">
        <span className="font-medium text-slate-500 dark:text-slate-400">Tip:</span> Videos are streamed from YouTube to keep costs at zero.
      </div>
    </nav>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-slate-200/60 bg-white/80 backdrop-blur-lg dark:border-slate-800/60 dark:bg-slate-950/80 md:block lg:w-80">
        {content}
      </aside>

      {/* Mobile drawer */}
      <div
        className={clsx(
          'fixed inset-0 z-50 md:hidden transition-all duration-300 ease-in-out',
          open ? 'pointer-events-auto' : 'pointer-events-none'
        )}
      >
        <div
          onClick={onClose}
          className={clsx(
            'absolute inset-0 bg-black/40 backdrop-blur-sm transition-all duration-300 ease-in-out',
            open ? 'opacity-100' : 'opacity-0'
          )}
        />

        <div
          className={clsx(
            'absolute left-0 top-0 h-full w-[min(85vw,320px)] bg-white shadow-2xl shadow-slate-200/60 dark:bg-slate-950 dark:shadow-slate-900/40',
            'transition-all duration-300 ease-in-out',
            open ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-[10px] font-bold text-white dark:bg-indigo-500">
                A
              </div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Navigation</div>
            </div>
            <button
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 active:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 dark:active:bg-slate-700"
              aria-label="Close menu"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          {content}
        </div>
      </div>
    </>
  );
}
