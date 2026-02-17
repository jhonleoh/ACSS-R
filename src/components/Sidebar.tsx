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
        <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">
          Locked modules require previous COC completion.
        </div>
      </div>

      <div className="flex-1 overflow-auto px-2 pb-4">
        <ul className="space-y-1">
          {items.map((it) => {
            const locked = it.cocNumber > currentCoc;
            const selected = it.cocNumber === selectedCoc;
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
                    'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-3 text-left text-sm transition-colors',
                    selected && 'bg-indigo-50/70 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300',
                    !selected && !locked && 'text-slate-700 hover:bg-indigo-50/50 dark:text-slate-300 dark:hover:bg-indigo-950/20',
                    locked && 'opacity-40'
                  )}
                >
                  <div className="min-w-0">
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

      <div className="px-4 py-3 text-xs text-slate-400 dark:text-slate-500">
        Tip: Videos are streamed from YouTube to keep costs at zero.
      </div>
    </nav>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-80 shrink-0 bg-white/80 shadow-sm shadow-slate-200/60 backdrop-blur-md dark:bg-slate-950/80 dark:shadow-slate-900/40 md:block">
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
            'absolute inset-0 bg-black/40 transition-all duration-300 ease-in-out',
            open ? 'opacity-100' : 'opacity-0'
          )}
        />

        <div
          className={clsx(
            'absolute left-0 top-0 h-full w-[min(88vw,320px)] bg-white/95 shadow-2xl shadow-slate-200/60 backdrop-blur-md dark:bg-slate-950/95 dark:shadow-slate-900/40',
            'transition-all duration-300 ease-in-out',
            open ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="flex items-center justify-between px-4 py-3">
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Navigation</div>
            <button
              onClick={onClose}
              className="rounded-xl bg-slate-100 px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              Close
            </button>
          </div>
          {content}
        </div>
      </div>
    </>
  );
}
