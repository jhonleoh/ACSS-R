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
import { ClipboardIcon } from '../components/Icons';

export default function DashboardPage() {
  const { user, profile } = useAuth();
  const { push } = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [curriculum, setCurriculum] = useState<CocNavItem[] | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, ProgressDoc>>({});
  const [selectedCoc, setSelectedCoc] = useState<number>(1);

  useEffect(() => {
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
          <aside className="hidden w-64 shrink-0 border-r border-slate-200/50 bg-white/70 backdrop-blur-2xl dark:border-slate-800/50 dark:bg-slate-950/60 md:block lg:w-72">
            <div className="space-y-3 p-4">
              <SkeletonLoader className="h-5 w-40" />
              <SkeletonLoader className="h-3 w-56" />
              <div className="mt-2 space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <SkeletonLoader key={i} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            </div>
          </aside>

          <main className="flex-1 px-3 py-4 sm:px-5 sm:py-5">
            <div className="grid gap-3 lg:grid-cols-3">
              <div className="space-y-3 lg:col-span-2">
                <SkeletonLoader className="h-24 w-full rounded-2xl" />
                <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <SkeletonLoader key={i} className="h-24 w-full rounded-xl" />
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <SkeletonLoader className="h-32 w-full rounded-2xl" />
                <SkeletonLoader className="h-24 w-full rounded-2xl" />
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

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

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

        <main className="flex-1 px-3 py-4 sm:px-5 sm:py-5">
          {/* Welcome header - compact on mobile */}
          <div className="mb-4 animate-fade-in sm:mb-5">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl lg:text-3xl">
              {greeting()}{profile?.displayName ? `, ${profile.displayName.split(' ')[0]}` : ''}!
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:mt-1.5 sm:text-sm">
              Continue your learning journey. Currently on COC {currentCoc}.
            </p>
          </div>

          {/* Stat cards - compact horizontal row on mobile */}
          <div className="mb-4 grid grid-cols-3 gap-2 sm:mb-5 sm:gap-3">
            <div className="stat-card animate-fade-in-up !p-3 sm:!p-4" style={{ animationDelay: '50ms' }}>
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400 sm:h-9 sm:w-9 sm:rounded-xl">
                  <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" /></svg>
                </div>
              </div>
              <div className="mt-1.5 sm:mt-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 sm:text-xs">Unlocked</div>
                <div className="text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">
                  {unlockedCocs}<span className="ml-0.5 text-xs font-medium text-slate-400 sm:ml-1 sm:text-sm">/{totalCocs || 1}</span>
                </div>
              </div>
            </div>

            <div className="stat-card animate-fade-in-up !p-3 sm:!p-4" style={{ animationDelay: '100ms' }}>
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-100 text-cyan-600 dark:bg-cyan-950/50 dark:text-cyan-400 sm:h-9 sm:w-9 sm:rounded-xl">
                  <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /></svg>
                </div>
              </div>
              <div className="mt-1.5 sm:mt-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 sm:text-xs">Selected</div>
                <div className="text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">COC {selected.cocNumber}</div>
              </div>
            </div>

            <div className="stat-card animate-fade-in-up !p-3 sm:!p-4" style={{ animationDelay: '150ms' }}>
              <div className="flex items-center gap-2">
                <div className={clsx(
                  'flex h-7 w-7 items-center justify-center rounded-lg sm:h-9 sm:w-9 sm:rounded-xl',
                  lockedSelected
                    ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
                    : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                )}>
                  {lockedSelected ? (
                    <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
                  ) : (
                    <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  )}
                </div>
              </div>
              <div className="mt-1.5 sm:mt-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 sm:text-xs">Progress</div>
                <div className="text-lg font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">
                  {lockedSelected ? 'Locked' : `${selectedProgress}%`}
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
            {/* Right column on desktop, top on mobile */}
            <div className="order-1 space-y-3 lg:order-2 xl:sticky xl:top-24 xl:self-start">
              {/* Progress Tracker Card - compact */}
              <div className="surface-card animate-fade-in p-3.5 sm:p-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-100 to-cyan-100 text-sky-600 dark:from-sky-950/50 dark:to-cyan-950/50 dark:text-sky-400 sm:h-8 sm:w-8 sm:rounded-xl">
                    <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  </div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 sm:text-sm">Overall Progress</div>
                </div>
                <div className="mt-3">
                  <ProgressBar value={cocCompletionPercent} label="COCs completed" />
                </div>
                <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-50/80 px-2.5 py-1.5 text-xs dark:bg-slate-800/50 sm:px-3 sm:py-2">
                  <span className="text-slate-500 dark:text-slate-400">Current COC</span>
                  <span className="font-bold text-sky-600 dark:text-sky-400">COC {currentCoc}</span>
                </div>
              </div>

              {/* Selected COC progress */}
              {!lockedSelected && totalLos > 0 && (
                <div className="surface-card animate-fade-in p-3.5 sm:p-4">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 sm:text-sm">COC {selected.cocNumber} Progress</div>
                  <div className="mt-2.5">
                    <ProgressBar value={selectedProgress} label={`${passedLos} of ${totalLos} LOs passed`} />
                  </div>
                </div>
              )}
            </div>

            {/* Left column - main content */}
            <div className="order-2 lg:order-1 lg:col-span-2">
              <div className="surface-card animate-slide-up p-3.5 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="section-tag !px-2 !py-1 !text-[10px] sm:!px-3 sm:!py-1.5 sm:!text-xs">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                      Selected Module
                    </div>
                    <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-slate-100 sm:mt-2.5 sm:text-lg lg:text-xl">
                      COC {selected.cocNumber}: {selected.data.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">
                      Choose a Learning Outcome below to review and start the assessment.
                    </p>
                  </div>
                </div>

                {lockedSelected ? (
                  <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 dark:border-amber-900/40 dark:bg-amber-950/30 sm:mt-4 sm:gap-3 sm:p-4">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/40 sm:h-8 sm:w-8">
                      <svg className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                    </div>
                    <span className="text-xs font-medium text-amber-900 dark:text-amber-100 sm:text-sm">
                      This COC is locked. Complete all LOs in COC {selected.cocNumber - 1} first.
                    </span>
                  </div>
                ) : null}

                <div className="mt-3 grid gap-2 grid-cols-1 sm:mt-4 sm:grid-cols-2 sm:gap-3">
                  {selected.data.learning_outcomes.map((lo, loIdx) => {
                    const key = loKey(selected.cocNumber, lo.lo_id);
                    const p = progressMap[key];
                    const passed = Boolean(p?.passed);
                    const score = typeof p?.score === 'number' ? p.score : null;

                    return (
                      <div
                        key={lo.lo_id}
                        className={clsx(
                          'group surface-card-soft animate-fade-in-up !p-3 transition-all duration-300 sm:!p-4',
                          !lockedSelected && 'hover:border-sky-200/80 hover:shadow-card-hover dark:hover:border-sky-800/40',
                          lockedSelected && 'pointer-events-none opacity-40'
                        )}
                        style={{ animationDelay: `${loIdx * 60}ms` }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100 sm:text-sm">{lo.title}</div>
                            <div className="mt-0.5 text-[10px] font-medium text-slate-400 dark:text-slate-500 sm:text-[11px]">LO {lo.lo_id}</div>
                          </div>
                          {passed ? (
                            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 shadow-sm dark:bg-emerald-900/40 sm:h-7 sm:w-7">
                              <svg className="h-3 w-3 text-emerald-600 dark:text-emerald-400 sm:h-3.5 sm:w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1 sm:mt-2.5 sm:gap-1.5">
                          {passed ? (
                            <span className="badge-success">Passed</span>
                          ) : (
                            <span className="badge-neutral">Not passed</span>
                          )}
                          {score !== null ? (
                            <span className="badge-neutral">{score}/20</span>
                          ) : null}
                        </div>

                        <div className="mt-2.5 sm:mt-3">
                          <Link
                            to={`/coc/${selected.cocNumber}/lo/${lo.lo_id}`}
                            onClick={(e) => {
                              if (lockedSelected) e.preventDefault();
                            }}
                            className={clsx(
                              'btn-primary w-full text-center !py-2 !text-xs sm:!py-2.5 sm:!text-sm',
                              lockedSelected && 'pointer-events-none opacity-60'
                            )}
                          >
                            <ClipboardIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {passed ? 'Review' : 'Start Assessment'}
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
