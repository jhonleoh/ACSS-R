import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sidebar, { CocNavItem } from '../components/Sidebar';
import ProgressBar from '../components/ProgressBar';
import SkeletonLoader from '../components/SkeletonLoader';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getAllCurriculumDocs, getAllProgress } from '../lib/firestore';
import type { ProgressDoc } from '../lib/types';
import { loKey, percent, safeNumber, effectiveUnlockedCoc } from '../lib/utils';
import clsx from 'clsx';

export default function DashboardPage() {
  const { user, profile } = useAuth();
  const { push } = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [curriculum, setCurriculum] = useState<CocNavItem[] | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, ProgressDoc>>({});
  const [selectedCoc, setSelectedCoc] = useState<number>(1);

  useEffect(() => {
    // Keep selected coc aligned with user progress
    if (profile?.current_coc) {
      const eff = effectiveUnlockedCoc(profile);
      setSelectedCoc((prev) => Math.min(Math.max(prev, 1), eff));
    }
  }, [profile?.current_coc, profile?.manual_unlock_coc, profile?.manual_lock_coc]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const docs = await getAllCurriculumDocs();
        if (cancelled) return;
        const items: CocNavItem[] = docs.map((x) => ({
          id: x.id,
          data: x.data,
          cocNumber: safeNumber(x.id.replace('coc_', ''), 0),
        }));
        setCurriculum(items);

        // Default selected COC: user's current_coc (if exists), else first.
        if (profile?.current_coc) {
          setSelectedCoc(effectiveUnlockedCoc(profile));
        } else if (items.length > 0) {
          setSelectedCoc(items[0]!.cocNumber);
        }
      } catch {
        push('Could not load curriculum. Check Firestore rules and data.', 'error');
        setCurriculum([]);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!user) return;

    (async () => {
      try {
        const all = await getAllProgress(user.uid);
        if (cancelled) return;
        const map: Record<string, ProgressDoc> = {};
        for (const p of all) map[p.lo_id] = p;
        setProgressMap(map);
      } catch {
        // Not fatal
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const currentCoc = profile ? effectiveUnlockedCoc(profile) : 1;

  const selected = useMemo(() => {
    const items = curriculum ?? [];
    return items.find((x) => x.cocNumber === selectedCoc) ?? items[0] ?? null;
  }, [curriculum, selectedCoc]);

  const cocCompletionPercent = useMemo(() => {
    const total = curriculum?.length ?? 0;
    const completed = Math.max(0, Math.min(currentCoc - 1, total));
    return percent(completed, total);
  }, [curriculum?.length, currentCoc]);

  if (!curriculum || !selected) {
    return (
      <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
        <Navbar />
        <div className="mx-auto flex max-w-7xl">
          <aside className="hidden w-80 shrink-0 bg-white/80 backdrop-blur-md shadow-sm shadow-slate-200/60 dark:bg-slate-950/80 dark:shadow-slate-900/40 md:block">
            <div className="space-y-3 p-4">
              <SkeletonLoader className="h-5 w-40" />
              <SkeletonLoader className="h-3 w-56" />
              <div className="mt-2 space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <SkeletonLoader key={i} className="h-14 w-full rounded-2xl" />
                ))}
              </div>
            </div>
          </aside>

          <main className="flex-1 px-4 py-6">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-4 md:col-span-2">
                <SkeletonLoader className="h-32 w-full rounded-2xl" />
                <div className="grid gap-3 sm:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <SkeletonLoader key={i} className="h-32 w-full rounded-xl" />
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <SkeletonLoader className="h-40 w-full rounded-2xl" />
                <SkeletonLoader className="h-28 w-full rounded-2xl" />
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const lockedSelected = selected.cocNumber > currentCoc;

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <Navbar onMenu={() => setSidebarOpen(true)} />
      <div className="mx-auto flex max-w-7xl">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          items={curriculum}
          currentCoc={currentCoc}
          selectedCoc={selected.cocNumber}
          onSelect={(n) => setSelectedCoc(n)}
        />

        <main className="flex-1 px-4 py-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="order-2 md:order-1 md:col-span-2">
              <div className="rounded-2xl bg-white p-5 shadow-xl shadow-slate-200/60 dark:bg-slate-900 dark:shadow-slate-900/40">
                <div className="text-sm font-medium text-indigo-600 dark:text-indigo-400">Selected module</div>
                <div className="mt-1 text-xl font-bold text-slate-800 dark:text-slate-100">
                  COC {selected.cocNumber}: {selected.data.title}
                </div>
                <div className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  Choose a Learning Outcome below. Assessments are 20 items each.
                </div>

                {lockedSelected ? (
                  <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
                    This COC is locked. Complete the previous COC first.
                  </div>
                ) : null}

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {selected.data.learning_outcomes.map((lo) => {
                    const key = loKey(selected.cocNumber, lo.lo_id);
                    const p = progressMap[key];
                    const passed = Boolean(p?.passed);
                    const score = typeof p?.score === 'number' ? p.score : null;

                    return (
                      <div
                        key={lo.lo_id}
                        className={clsx(
                          'rounded-2xl bg-white p-4 shadow-lg shadow-slate-200/50 transition-shadow hover:shadow-xl dark:bg-slate-900 dark:shadow-slate-900/30',
                          lockedSelected && 'opacity-50'
                        )}
                      >
                        <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{lo.title}</div>
                        <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">{key}</div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {passed ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-100">
                              Passed
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                              Not passed
                            </span>
                          )}
                          {score !== null ? (
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                              Score: {score}/20
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                          <Link
                            to={`/coc/${selected.cocNumber}/lo/${lo.lo_id}`}
                            onClick={(e) => {
                              if (lockedSelected) e.preventDefault();
                            }}
                            className={clsx(
                              'inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                              'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                              lockedSelected && 'pointer-events-none'
                            )}
                          >
                            Open lesson
                          </Link>
                          <Link
                            to={`/quiz/${selected.cocNumber}/${lo.lo_id}`}
                            onClick={(e) => {
                              if (lockedSelected) e.preventDefault();
                            }}
                            className={clsx(
                              'inline-flex items-center justify-center rounded-xl bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-md shadow-indigo-500/25 transition-all hover:bg-indigo-700 hover:shadow-lg dark:bg-indigo-500 dark:hover:bg-indigo-600',
                              lockedSelected && 'pointer-events-none opacity-60'
                            )}
                          >
                            Take quiz
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="order-1 space-y-4 md:order-2">
              <div className="rounded-2xl bg-white p-5 shadow-xl shadow-slate-200/60 dark:bg-slate-900 dark:shadow-slate-900/40">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Progress Tracker</div>
                <div className="mt-3">
                  <ProgressBar value={cocCompletionPercent} label="COCs completed" />
                </div>
                <div className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  Current unlocked COC: <span className="font-semibold text-indigo-600 dark:text-indigo-400">COC {currentCoc}</span>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
