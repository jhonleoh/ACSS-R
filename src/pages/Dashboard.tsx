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
import { BookOpenIcon, ClipboardIcon } from '../components/Icons';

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
      <div className="min-h-screen">
        <Navbar />
        <div className="mx-auto flex max-w-7xl">
          <aside className="hidden w-72 shrink-0 border-r border-slate-200/60 bg-white/65 backdrop-blur-2xl dark:border-slate-800/60 dark:bg-slate-950/55 md:block lg:w-80">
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

          <main className="flex-1 px-4 py-6 sm:px-6">
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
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

  // Count passed LOs for the selected COC
  const totalLos = selected.data.learning_outcomes.length;
  const passedLos = selected.data.learning_outcomes.filter((lo) => {
    const k = loKey(selected.cocNumber, lo.lo_id);
    return Boolean(progressMap[k]?.passed);
  }).length;
  const totalCocs = curriculum.length;
  const unlockedCocs = Math.max(1, Math.min(currentCoc, totalCocs || 1));
  const selectedProgress = totalLos > 0 ? percent(passedLos, totalLos) : 0;

  return (
    <div className="min-h-screen">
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

        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6">
          {/* Welcome header */}
          <div className="mb-5 animate-fade-in sm:mb-6">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">
              Welcome back{profile?.displayName ? `, ${profile.displayName.split(' ')[0]}` : ''}!
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              Continue your learning journey with focused lessons and timed quizzes. You are currently on COC {currentCoc}.
            </p>
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="surface-card-soft p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Unlocked COCs</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {unlockedCocs}
                <span className="ml-1 text-sm font-medium text-slate-400">/ {totalCocs || 1}</span>
              </div>
            </div>
            <div className="surface-card-soft p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Selected COC</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">COC {selected.cocNumber}</div>
            </div>
            <div className="surface-card-soft p-4 sm:col-span-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Selected Progress</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {lockedSelected ? 'Locked' : `${selectedProgress}%`}
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* Right column on desktop, top on mobile */}
            <div className="order-1 space-y-4 lg:order-2 xl:sticky xl:top-24 xl:self-start">
              {/* Progress Tracker Card */}
              <div className="surface-card animate-fade-in p-5">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  </div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Overall Progress</div>
                </div>
                <div className="mt-4">
                  <ProgressBar value={cocCompletionPercent} label="COCs completed" />
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-slate-500 dark:text-slate-400">Current COC</span>
                  <span className="font-semibold text-sky-600 dark:text-sky-400">COC {currentCoc}</span>
                </div>
              </div>

              {/* Selected COC progress */}
              {!lockedSelected && totalLos > 0 && (
                <div className="surface-card animate-fade-in p-5">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">COC {selected.cocNumber} Progress</div>
                  <div className="mt-3">
                    <ProgressBar value={selectedProgress} label={`${passedLos} of ${totalLos} LOs passed`} />
                  </div>
                </div>
              )}
            </div>

            {/* Left column - main content */}
            <div className="order-2 lg:order-1 lg:col-span-2">
              <div className="surface-card animate-slide-up p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="section-tag">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                      Selected Module
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-xl">
                      COC {selected.cocNumber}: {selected.data.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                      Choose a Learning Outcome below to study or take a quiz.
                    </p>
                  </div>
                </div>

                {lockedSelected ? (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 dark:border-amber-900/40 dark:bg-amber-950/30">
                    <svg className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                    <span className="text-sm font-medium text-amber-900 dark:text-amber-100">
                      This COC is locked. Complete all LOs in COC {selected.cocNumber - 1} first.
                    </span>
                  </div>
                ) : null}

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {selected.data.learning_outcomes.map((lo, loIdx) => {
                    const key = loKey(selected.cocNumber, lo.lo_id);
                    const p = progressMap[key];
                    const passed = Boolean(p?.passed);
                    const score = typeof p?.score === 'number' ? p.score : null;

                    return (
                      <div
                        key={lo.lo_id}
                        className={clsx(
                          'group surface-card-soft p-4 transition-all hover:border-sky-200 hover:shadow-md dark:hover:border-sky-900/40',
                          lockedSelected && 'pointer-events-none opacity-50'
                        )}
                        style={{ animationDelay: `${loIdx * 50}ms` }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{lo.title}</div>
                            <div className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">LO {lo.lo_id}</div>
                          </div>
                          {passed ? (
                            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40">
                              <svg className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {passed ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                              Passed
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              Not passed
                            </span>
                          )}
                          {score !== null ? (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              {score}/20
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-4 flex gap-2">
                          <Link
                            to={`/coc/${selected.cocNumber}/lo/${lo.lo_id}`}
                            onClick={(e) => {
                              if (lockedSelected) e.preventDefault();
                            }}
                            className={clsx(
                              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                              'bg-slate-100 text-slate-600 hover:bg-slate-200 active:bg-slate-300 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600',
                              lockedSelected && 'pointer-events-none'
                            )}
                          >
                            <BookOpenIcon className="h-4 w-4" /> Lesson
                          </Link>
                          <Link
                            to={`/quiz/${selected.cocNumber}/${lo.lo_id}`}
                            onClick={(e) => {
                              if (lockedSelected) e.preventDefault();
                            }}
                            className={clsx(
                              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-sky-700 active:bg-sky-800 dark:bg-sky-500 dark:hover:bg-sky-600',
                              lockedSelected && 'pointer-events-none opacity-60'
                            )}
                          >
                            <ClipboardIcon className="h-4 w-4" /> Quiz
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
