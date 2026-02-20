import React, { useEffect } from 'react';
import clsx from 'clsx';
import type { CurriculumDoc } from '../lib/types';
import { LockIcon } from './Icons';
import Wordmark from './Wordmark';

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
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const desktopContent = (
    <nav className="flex h-full flex-col">
      <div className="px-4 py-5">
        <div className="text-sm font-bold text-slate-800 dark:text-slate-100">Competency Modules</div>
        <div className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Complete each module sequentially to unlock the next.
        </div>
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sky-50/80 px-3 py-1.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-100/80 dark:bg-sky-900/30 dark:text-sky-300 dark:ring-sky-800/40">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
          Unlocked: COC {currentCoc}
        </div>
      </div>

      <div className="flex-1 overflow-auto px-3 pb-4">
        <ul className="space-y-1">
          {items.map((it) => {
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
                    'group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition-all duration-200',
                    selected && 'bg-sky-50/80 text-sky-800 shadow-sm ring-1 ring-sky-200/60 dark:bg-sky-950/30 dark:text-sky-200 dark:ring-sky-800/40',
                    !selected && !locked && 'text-slate-700 hover:bg-slate-50/80 active:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/40 dark:active:bg-slate-800',
                    locked && 'cursor-not-allowed opacity-35'
                  )}
                >
                  <div
                    className={clsx(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-all duration-200',
                      completed && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400',
                      selected && !completed && 'bg-sky-100 text-sky-700 shadow-sm dark:bg-sky-900/40 dark:text-sky-300',
                      !selected && !completed && !locked && 'bg-slate-100 text-slate-500 group-hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-400',
                      locked && 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                    )}
                  >
                    {completed ? (
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    ) : (
                      it.cocNumber
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium leading-tight">COC {it.cocNumber}</div>
                    <div className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">{it.data.title}</div>
                    <div className="mt-1.5">
                      {completed ? (
                        <span className="badge-success">Completed</span>
                      ) : selected ? (
                        <span className="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 ring-1 ring-sky-100 dark:bg-sky-900/30 dark:text-sky-300 dark:ring-sky-800/40">Selected</span>
                      ) : locked ? (
                        <span className="badge-neutral">Locked</span>
                      ) : (
                        <span className="badge-neutral">Available</span>
                      )}
                    </div>
                  </div>
                  {locked ? <LockIcon className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-600" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );

  // Mobile drawer content - more compact
  const mobileContent = (
    <nav className="flex h-full flex-col">
      <div className="px-3.5 py-3">
        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Competency Modules</div>
        <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-sky-50/80 px-2 py-1 text-[10px] font-semibold text-sky-700 ring-1 ring-sky-100/80 dark:bg-sky-900/30 dark:text-sky-300 dark:ring-sky-800/40">
          <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
          Unlocked: COC {currentCoc}
        </div>
      </div>

      <div className="flex-1 overflow-auto px-2 pb-3">
        <ul className="space-y-0.5">
          {items.map((it) => {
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
                    'group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-all duration-200',
                    selected && 'bg-sky-50/80 text-sky-800 shadow-sm ring-1 ring-sky-200/60 dark:bg-sky-950/30 dark:text-sky-200 dark:ring-sky-800/40',
                    !selected && !locked && 'text-slate-700 hover:bg-slate-50/80 active:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/40 dark:active:bg-slate-800',
                    locked && 'cursor-not-allowed opacity-35'
                  )}
                >
                  <div
                    className={clsx(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold transition-all duration-200',
                      completed && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400',
                      selected && !completed && 'bg-sky-100 text-sky-700 shadow-sm dark:bg-sky-900/40 dark:text-sky-300',
                      !selected && !completed && !locked && 'bg-slate-100 text-slate-500 group-hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-400',
                      locked && 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                    )}
                  >
                    {completed ? (
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                    ) : (
                      it.cocNumber
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-medium leading-tight">COC {it.cocNumber}</span>
                      {completed ? (
                        <span className="badge-success !text-[8px] !px-1.5 !py-0">Done</span>
                      ) : selected ? (
                        <span className="inline-flex items-center rounded-full bg-sky-50 px-1.5 py-0 text-[8px] font-semibold text-sky-700 ring-1 ring-sky-100 dark:bg-sky-900/30 dark:text-sky-300 dark:ring-sky-800/40">Active</span>
                      ) : locked ? (
                        <span className="badge-neutral !text-[8px] !px-1.5 !py-0">Locked</span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-slate-400 dark:text-slate-500">{it.data.title}</div>
                  </div>
                  {locked ? <LockIcon className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-600" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/50 bg-white/70 backdrop-blur-2xl dark:border-slate-800/50 dark:bg-slate-950/60 md:block lg:w-72">
        {desktopContent}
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
            'absolute inset-0 bg-slate-950/50 backdrop-blur-sm transition-all duration-300 ease-in-out',
            open ? 'opacity-100' : 'opacity-0'
          )}
        />

        <div
          className={clsx(
            'absolute left-0 top-0 h-full w-[min(78vw,300px)] overflow-hidden border-r border-slate-200/50 bg-white/98 shadow-2xl shadow-slate-900/15 backdrop-blur-xl dark:border-slate-700/50 dark:bg-slate-950/98 dark:shadow-black/40',
            'transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
            open ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="flex items-center justify-between border-b border-slate-100/80 px-3 py-2.5 dark:border-slate-800/80">
            <div>
              <Wordmark size="sm" />
            </div>
            <button
              onClick={onClose}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-all duration-200 hover:bg-slate-100 active:bg-slate-200 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800 dark:active:bg-slate-700"
              aria-label="Close menu"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          {mobileContent}
        </div>
      </div>
    </>
  );
}
