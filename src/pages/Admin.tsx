import React, { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  adminDeleteAllProgress,
  adminGetUserProgress,
  adminListUsers,
  adminUpdateUser,
  getAppSettings,
  setAppSettings,
} from '../lib/firestore';
import type { AppSettings, ProgressDoc, UserProfile } from '../lib/types';
import { auth } from '../firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import AdminSeedPage from './AdminSeed';
import { clamp } from '../lib/utils';
import AdminCurriculumEditor from '../components/AdminCurriculumEditor';
import AdminQuizEditor from '../components/AdminQuizEditor';
import { friendlyErrorMessage, logFriendlyError } from '../lib/firebaseAuthErrors';
import clsx from 'clsx';

type TabKey = 'overview' | 'students' | 'curriculum' | 'quizzes' | 'settings' | 'seed';
type OverviewStats = {
  totalStudents: number;
  activeLearners: number;
  passRate: number;
  hardestLoId: string | null;
  hardestLoPassRate: number | null;
  totalProgressDocs: number;
};

const TAB_CONFIG: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  {
    key: 'overview',
    label: 'Overview',
    icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.5h3.75V21H3v-7.5zm7.125-4.5h3.75V21h-3.75V9zm7.125-6h3.75v18h-3.75V3z" /></svg>,
  },
  {
    key: 'students',
    label: 'Students',
    icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
  },
  {
    key: 'curriculum',
    label: 'Curriculum',
    icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>,
  },
  {
    key: 'quizzes',
    label: 'Quizzes',
    icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
  },
  {
    key: 'settings',
    label: 'Settings',
    icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
  },
  {
    key: 'seed',
    label: 'Seeder',
    icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>,
  },
];

export default function AdminPage() {
  const { profile, loading } = useAuth();
  const { push } = useToast();

  const [tab, setTab] = useState<TabKey>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedContentCocId, setSelectedContentCocId] = useState<string>('');

  // Students
  const [users, setUsers] = useState<Array<{ uid: string; profile: UserProfile }>>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedProgress, setSelectedProgress] = useState<ProgressDoc[] | null>(null);
  const [studentBusy, setStudentBusy] = useState(false);
  const [studentDetailOpen, setStudentDetailOpen] = useState(false);

  // Settings
  const [settings, setSettings] = useState<AppSettings>({ passing_percent: 75 });
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewStats, setOverviewStats] = useState<OverviewStats>({
    totalStudents: 0,
    activeLearners: 0,
    passRate: 0,
    hardestLoId: null,
    hardestLoPassRate: null,
    totalProgressDocs: 0,
  });

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const p = u.profile;
      return (
        (p.displayName ?? '').toLowerCase().includes(q) ||
        (p.email ?? '').toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, query]);

  const selectedUser = useMemo(() => {
    if (!selectedUid) return null;
    return users.find((u) => u.uid === selectedUid) ?? null;
  }, [users, selectedUid]);

  // Load admin data
  useEffect(() => {
    if (!profile || profile.role !== 'admin') return;

    (async () => {
      try {
        const s = await getAppSettings();
        setSettings(s);
      } catch {
        // ignore
      }
    })();
  }, [profile?.role]);

  const refreshUsers = async () => {
    setUsersLoading(true);
    try {
      const list = await adminListUsers();
      list.sort((a, b) => (a.profile.role === b.profile.role ? 0 : a.profile.role === 'student' ? -1 : 1));
      setUsers(list);
    } catch (err: unknown) {
      logFriendlyError('Admin load users', err);
      push(friendlyErrorMessage(err, 'Could not load users. Update Firestore rules to allow admin read.'), 'error');
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (profile?.role === 'admin') {
      refreshUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.role]);

  const loadStudentProgress = async (uid: string) => {
    setSelectedUid(uid);
    setSelectedProgress(null);
    setStudentDetailOpen(true);
    try {
      const prog = await adminGetUserProgress(uid);
      prog.sort((a, b) => (a.lo_id ?? '').localeCompare(b.lo_id ?? ''));
      setSelectedProgress(prog);
    } catch (err: unknown) {
      logFriendlyError('Admin load student progress', err);
      push(friendlyErrorMessage(err, 'Could not load student progress.'), 'error');
    }
  };

  const sendReset = async (email: string) => {
    setStudentBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      push(`Password reset email sent to ${email}`, 'success');
    } catch (err: unknown) {
      logFriendlyError('Admin send reset email', err);
      push(friendlyErrorMessage(err, 'Could not send reset email.'), 'error');
    } finally {
      setStudentBusy(false);
    }
  };

  const updateOverrides = async (uid: string, patch: Partial<UserProfile>) => {
    setStudentBusy(true);
    try {
      const existing = users.find((u) => u.uid === uid)?.profile;
      const current = Number(existing?.current_coc ?? 1);
      const mu = patch.manual_unlock_coc;
      const ml = patch.manual_lock_coc;
      const next: Partial<UserProfile> = { ...patch };

      if (typeof mu === 'number' && Number.isFinite(mu) && mu > current) {
        next.current_coc = mu;
      }
      if (typeof ml === 'number' && Number.isFinite(ml) && ml < (next.current_coc ?? current)) {
        next.current_coc = ml;
      }

      await adminUpdateUser(uid, next);
      push('Student updated.', 'success');
      await refreshUsers();
    } catch (err: unknown) {
      logFriendlyError('Admin update student', err);
      push(friendlyErrorMessage(err, 'Could not update student.'), 'error');
    } finally {
      setStudentBusy(false);
    }
  };

  const resetAllProgress = async (uid: string) => {
    if (!confirm('Clear all progress for this student? This cannot be undone.')) return;
    setStudentBusy(true);
    try {
      await adminDeleteAllProgress(uid);
      push('Progress cleared.', 'success');
      await loadStudentProgress(uid);
    } catch (err: unknown) {
      logFriendlyError('Admin clear progress', err);
      push(friendlyErrorMessage(err, 'Could not clear progress.'), 'error');
    } finally {
      setStudentBusy(false);
    }
  };

  const saveSettings = async () => {
    setSettingsBusy(true);
    try {
      const pp = clamp(Number(settings.passing_percent ?? 75), 1, 100);
      await setAppSettings({ passing_percent: pp });
      push('Settings saved.', 'success');
      setSettings({ passing_percent: pp });
    } catch (err: unknown) {
      logFriendlyError('Admin save settings', err);
      push(friendlyErrorMessage(err, 'Could not save settings.'), 'error');
    } finally {
      setSettingsBusy(false);
    }
  };

  const loadOverviewStats = async () => {
    setOverviewLoading(true);
    try {
      const students = users.filter((u) => u.profile.role === 'student');
      const totalStudents = students.length;
      const activeLearners = students.filter((u) => Number(u.profile.current_coc ?? 1) > 1).length;

      if (students.length === 0) {
        setOverviewStats({
          totalStudents,
          activeLearners,
          passRate: 0,
          hardestLoId: null,
          hardestLoPassRate: null,
          totalProgressDocs: 0,
        });
        return;
      }

      const progressByStudent = await Promise.all(
        students.map(async (u) => {
          try {
            return await adminGetUserProgress(u.uid);
          } catch {
            return [];
          }
        })
      );

      let totalProgressDocs = 0;
      let passedProgressDocs = 0;
      const loAgg = new Map<string, { passed: number; total: number }>();

      for (const progressDocs of progressByStudent) {
        for (const p of progressDocs) {
          totalProgressDocs += 1;
          if (p.passed) passedProgressDocs += 1;

          const key = String(p.lo_id ?? '');
          if (!key) continue;
          const prev = loAgg.get(key) ?? { passed: 0, total: 0 };
          loAgg.set(key, {
            passed: prev.passed + (p.passed ? 1 : 0),
            total: prev.total + 1,
          });
        }
      }

      let hardestLoId: string | null = null;
      let hardestLoPassRate: number | null = null;
      for (const [loId, agg] of loAgg.entries()) {
        if (agg.total <= 0) continue;
        const loRate = (agg.passed / agg.total) * 100;
        if (hardestLoPassRate === null || loRate < hardestLoPassRate) {
          hardestLoPassRate = loRate;
          hardestLoId = loId;
        }
      }

      const passRate = totalProgressDocs > 0 ? (passedProgressDocs / totalProgressDocs) * 100 : 0;
      setOverviewStats({
        totalStudents,
        activeLearners,
        passRate,
        hardestLoId,
        hardestLoPassRate,
        totalProgressDocs,
      });
    } finally {
      setOverviewLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'overview' && users.length > 0) {
      loadOverviewStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, users.length]);

  if (loading) {
    return (
      <div className="min-h-screen">
        <Navbar onMenu={() => setMobileMenuOpen(true)} />
        <LoadingSpinner label="Loading admin..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar onMenu={() => setMobileMenuOpen(true)} />

      {/* Mobile admin drawer */}
      <div
        className={clsx(
          'fixed inset-0 z-50 md:hidden transition-all duration-300 ease-in-out',
          mobileMenuOpen ? 'pointer-events-auto' : 'pointer-events-none'
        )}
      >
        <div
          onClick={() => setMobileMenuOpen(false)}
          className={clsx(
            'absolute inset-0 bg-slate-950/50 backdrop-blur-sm transition-all duration-300 ease-in-out',
            mobileMenuOpen ? 'opacity-100' : 'opacity-0'
          )}
        />
        <div
          className={clsx(
            'absolute left-0 top-0 h-full w-[min(78vw,280px)] overflow-hidden border-r border-slate-200 bg-white shadow-2xl shadow-slate-900/20 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/50',
            'transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Admin Panel</div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-700 transition-all duration-200 hover:bg-slate-100 active:bg-slate-200 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800 dark:active:bg-slate-700"
              aria-label="Close menu"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-2 py-3">
            <ul className="space-y-0.5">
              {TAB_CONFIG.map((t) => (
                <li key={t.key}>
                  <button
                    onClick={() => {
                      setTab(t.key);
                      setMobileMenuOpen(false);
                    }}
                    className={clsx(
                      'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-200',
                      tab === t.key
                        ? 'bg-sky-50 text-sky-700 shadow-sm ring-1 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-800/60'
                        : 'text-slate-800 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white'
                    )}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1400px]">
        {/* Sidebar navigation - desktop */}
        <aside className="hidden w-56 shrink-0 border-r border-slate-200/50 bg-white/70 backdrop-blur-2xl dark:border-slate-800/50 dark:bg-slate-950/60 md:block">
          <div className="sticky top-[57px] flex h-[calc(100vh-57px)] flex-col">
            <div className="px-4 pt-5 pb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Admin Panel</div>
            </div>
            <nav className="flex-1 overflow-y-auto px-2 pb-4">
              <ul className="space-y-0.5">
                {TAB_CONFIG.map((t) => (
                  <li key={t.key}>
                    <button
                      onClick={() => setTab(t.key)}
                      className={clsx(
                        'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-200',
                        tab === t.key
                          ? 'bg-sky-50/80 text-sky-700 shadow-sm ring-1 ring-sky-100/80 dark:bg-sky-950/30 dark:text-sky-300 dark:ring-sky-800/40'
                          : 'text-slate-600 hover:bg-slate-50/80 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/40 dark:hover:text-slate-200'
                      )}
                    >
                      {t.icon}
                      {t.label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 px-3 py-4 sm:px-5 sm:py-5">
          {/* Page header - compact */}
          <div className="mb-4 animate-fade-in sm:mb-5">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">
              {TAB_CONFIG.find((t) => t.key === tab)?.label ?? 'Admin'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
              {tab === 'overview' && 'Platform analytics and student performance'}
              {tab === 'students' && 'View and manage student accounts'}
              {tab === 'curriculum' && 'Create, edit, and delete competencies and learning outcomes'}
              {tab === 'quizzes' && 'Create, edit, and delete quizzes and questions'}
              {tab === 'settings' && 'Configure passing score and app settings'}
              {tab === 'seed' && 'Seed sample curriculum and quizzes into Firestore'}
            </p>
          </div>

          {/* ===== OVERVIEW TAB ===== */}
          {tab === 'overview' && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex justify-end">
                <button
                  onClick={loadOverviewStats}
                  disabled={overviewLoading}
                  className="btn-soft !px-3 !py-1.5 !text-xs disabled:opacity-60"
                >
                  <svg className={`h-3 w-3 ${overviewLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                  {overviewLoading ? 'Loading...' : 'Refresh'}
                </button>
              </div>

              <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
                <MiniStatCard
                  color="sky"
                  icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                  label="Students"
                  value={overviewLoading ? '...' : String(overviewStats.totalStudents)}
                  sub="Registered"
                />
                <MiniStatCard
                  color="cyan"
                  icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>}
                  label="Active"
                  value={overviewLoading ? '...' : String(overviewStats.activeLearners)}
                  sub="Past COC 1"
                />
                <MiniStatCard
                  color="emerald"
                  icon={<svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
                  label="Pass Rate"
                  value={overviewLoading ? '...' : `${overviewStats.passRate.toFixed(1)}%`}
                  sub={`${overviewStats.totalProgressDocs} records`}
                />
              </div>

              {overviewStats.hardestLoId && (
                <div className="rounded-xl border border-amber-200/60 bg-amber-50/60 p-3 text-xs dark:border-amber-900/40 dark:bg-amber-950/20">
                  <span className="font-semibold text-amber-800 dark:text-amber-200">Hardest module:</span>{' '}
                  <span className="font-mono text-amber-700 dark:text-amber-300">{overviewStats.hardestLoId}</span>{' '}
                  <span className="text-amber-600 dark:text-amber-400">({(overviewStats.hardestLoPassRate ?? 0).toFixed(1)}% pass rate)</span>
                </div>
              )}
            </div>
          )}

          {/* ===== STUDENTS TAB ===== */}
          {tab === 'students' && (
            <div className="animate-fade-in">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, email, or UID..."
                  className="input-field !py-2 !text-xs sm:max-w-xs"
                />
                <button
                  onClick={refreshUsers}
                  disabled={usersLoading}
                  className="btn-soft !px-3 !py-1.5 !text-xs shrink-0 disabled:opacity-60"
                >
                  {usersLoading ? 'Loading...' : 'Refresh'}
                </button>
              </div>

              <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1fr]">
                {/* Student list */}
                <div className="surface-card overflow-hidden !p-0">
                  <div className="max-h-[calc(100vh-220px)] overflow-auto lg:max-h-[calc(100vh-200px)]">
                    {usersLoading ? (
                      <div className="p-4 text-xs text-slate-500">Loading...</div>
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {filteredUsers.map((u) => {
                          const initials = (u.profile.displayName || u.profile.email || '?')
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((w) => w[0]?.toUpperCase() ?? '')
                            .join('');
                          const isSelected = selectedUid === u.uid;
                          return (
                            <li key={u.uid}>
                              <button
                                className={clsx(
                                  'flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors',
                                  isSelected
                                    ? 'bg-sky-50/70 dark:bg-sky-950/30'
                                    : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                                )}
                                onClick={() => loadStudentProgress(u.uid)}
                              >
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-cyan-500 text-[10px] font-bold text-white">
                                  {initials}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                                    {u.profile.displayName || '(No name)'}
                                  </div>
                                  <div className="truncate text-[10px] text-slate-400 dark:text-slate-500">{u.profile.email}</div>
                                </div>
                                <div className="shrink-0 text-right">
                                  <div className={clsx(
                                    'rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase',
                                    u.profile.role === 'admin'
                                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                  )}>
                                    {u.profile.role}
                                  </div>
                                  <div className="mt-0.5 text-[10px] text-slate-400">COC {u.profile.current_coc ?? 1}</div>
                                </div>
                              </button>
                            </li>
                          );
                        })}
                        {filteredUsers.length === 0 && (
                          <li className="p-4 text-xs text-slate-500">No users found.</li>
                        )}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Student detail panel - desktop inline, mobile slide-over */}
                <div className="hidden lg:block">
                  <StudentDetailPanel
                    user={selectedUser}
                    progress={selectedProgress}
                    busy={studentBusy}
                    onSendReset={sendReset}
                    onUpdateOverrides={updateOverrides}
                    onResetProgress={resetAllProgress}
                  />
                </div>
              </div>

              {/* Mobile slide-over for student detail */}
              {studentDetailOpen && selectedUser && (
                <div className="fixed inset-0 z-50 lg:hidden">
                  <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setStudentDetailOpen(false)} />
                  <div className="absolute inset-y-0 right-0 w-full max-w-md animate-slide-up overflow-y-auto bg-white shadow-2xl dark:bg-slate-900">
                    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200/60 bg-white/95 px-4 py-3 backdrop-blur-xl dark:border-slate-800/60 dark:bg-slate-900/95">
                      <span className="text-sm font-bold text-slate-800 dark:text-slate-100">Student Details</span>
                      <button
                        onClick={() => setStudentDetailOpen(false)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                      </button>
                    </div>
                    <div className="p-4">
                      <StudentDetailPanel
                        user={selectedUser}
                        progress={selectedProgress}
                        busy={studentBusy}
                        onSendReset={sendReset}
                        onUpdateOverrides={updateOverrides}
                        onResetProgress={resetAllProgress}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===== CURRICULUM TAB ===== */}
          {tab === 'curriculum' && (
            <div className="animate-fade-in">
              <AdminCurriculumEditor
                push={push}
                selectedCocId={selectedContentCocId}
                onSelectCocId={setSelectedContentCocId}
              />
            </div>
          )}

          {/* ===== QUIZZES TAB ===== */}
          {tab === 'quizzes' && (
            <div className="animate-fade-in">
              <AdminQuizEditor
                push={push}
                selectedCocId={selectedContentCocId}
                onSelectCocId={setSelectedContentCocId}
                onOpenCurriculum={() => setTab('curriculum')}
              />
            </div>
          )}

          {/* ===== SETTINGS TAB ===== */}
          {tab === 'settings' && (
            <div className="animate-fade-in max-w-lg">
              <div className="surface-card p-4 sm:p-5">
                <div className="text-sm font-bold text-slate-800 dark:text-slate-100">Passing Score</div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Set the minimum passing percentage for all quizzes. Recommended: 75-80%.</p>
                <div className="mt-4">
                  <label className="text-sm">
                    <div className="field-label">Passing percent</div>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={settings.passing_percent}
                      onChange={(e) => setSettings({ passing_percent: clamp(Number(e.target.value), 1, 100) })}
                      className="input-field !max-w-[120px]"
                    />
                  </label>
                  <button
                    onClick={saveSettings}
                    disabled={settingsBusy}
                    className="btn-primary mt-4 !px-4 !py-2 !text-sm disabled:opacity-60"
                  >
                    {settingsBusy ? 'Saving...' : 'Save settings'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===== SEED TAB ===== */}
          {tab === 'seed' && (
            <div className="animate-fade-in max-w-lg">
              <AdminSeedPage embedded />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

/* ===== Sub-components ===== */

function MiniStatCard({
  color,
  icon,
  label,
  value,
  sub,
}: {
  color: 'sky' | 'cyan' | 'emerald';
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  const colorMap = {
    sky: 'bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400',
    cyan: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-950/50 dark:text-cyan-400',
    emerald: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
  };

  return (
    <div className="surface-card !p-3 sm:!p-4">
      <div className="flex items-center gap-2">
        <div className={clsx('flex h-7 w-7 items-center justify-center rounded-lg sm:h-8 sm:w-8', colorMap[color])}>
          {icon}
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 sm:text-xs">{label}</span>
      </div>
      <div className="mt-2">
        <div className="text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl">{value}</div>
        <div className="text-[10px] text-slate-400 dark:text-slate-500 sm:text-xs">{sub}</div>
      </div>
    </div>
  );
}

function StudentDetailPanel({
  user,
  progress,
  busy,
  onSendReset,
  onUpdateOverrides,
  onResetProgress,
}: {
  user: { uid: string; profile: UserProfile } | null;
  progress: ProgressDoc[] | null;
  busy: boolean;
  onSendReset: (email: string) => void;
  onUpdateOverrides: (uid: string, patch: Partial<UserProfile>) => void;
  onResetProgress: (uid: string) => void;
}) {
  if (!user) {
    return (
      <div className="surface-card flex h-full min-h-[200px] items-center justify-center p-4">
        <span className="text-xs text-slate-400">Select a student to view details</span>
      </div>
    );
  }

  const initials = (user.profile.displayName || user.profile.email || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="surface-card overflow-hidden !p-0">
      {/* Header */}
      <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-3 dark:border-slate-800/60 dark:bg-slate-800/30">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-cyan-500 text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{user.profile.displayName || '(No name)'}</div>
            <div className="truncate text-[10px] text-slate-400 dark:text-slate-500">{user.profile.email}</div>
          </div>
          <div className={clsx(
            'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
            user.profile.role === 'admin'
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              : 'bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
          )}>
            {user.profile.role}
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Quick info */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-slate-50/80 px-3 py-2 dark:bg-slate-800/50">
            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">Current COC</div>
            <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{user.profile.current_coc ?? 1}</div>
          </div>
          <div className="rounded-lg bg-slate-50/80 px-3 py-2 dark:bg-slate-800/50">
            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">UID</div>
            <div className="truncate text-[10px] font-mono text-slate-600 dark:text-slate-400">{user.uid}</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-1.5">
          <button
            disabled={busy}
            onClick={() => onSendReset(user.profile.email)}
            className="btn-soft !px-2.5 !py-1.5 !text-[11px] disabled:opacity-60"
          >
            Reset password
          </button>
          <button
            disabled={busy}
            onClick={() => onResetProgress(user.uid)}
            className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/30"
          >
            Clear progress
          </button>
        </div>

        {/* Overrides */}
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs">
            <div className="mb-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">Unlock up to COC</div>
            <input
              type="number"
              key={user.uid + '_unlock'}
              defaultValue={user.profile.manual_unlock_coc ?? ''}
              min={1}
              className="input-field !py-1.5 !text-xs"
              onBlur={(e) => {
                const v = e.target.value === '' ? undefined : clamp(Number(e.target.value), 1, 999);
                onUpdateOverrides(user.uid, { manual_unlock_coc: v as number | undefined });
              }}
            />
          </label>
          <label className="text-xs">
            <div className="mb-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">Lock down to COC</div>
            <input
              type="number"
              key={user.uid + '_lock'}
              defaultValue={user.profile.manual_lock_coc ?? ''}
              min={1}
              className="input-field !py-1.5 !text-xs"
              onBlur={(e) => {
                const v = e.target.value === '' ? undefined : clamp(Number(e.target.value), 1, 999);
                onUpdateOverrides(user.uid, { manual_lock_coc: v as number | undefined });
              }}
            />
          </label>
        </div>

        {/* Progress table */}
        <div>
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Progress</div>
          {!progress ? (
            <div className="mt-2 text-[10px] text-slate-500">Loading...</div>
          ) : progress.length === 0 ? (
            <div className="mt-2 text-[10px] text-slate-500">No progress records yet.</div>
          ) : (
            <div className="mt-2 max-h-[200px] overflow-auto rounded-lg bg-slate-50/80 dark:bg-slate-800/50">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:bg-slate-800/80 dark:text-slate-500">
                  <tr>
                    <th className="px-2.5 py-1.5">LO</th>
                    <th className="px-2.5 py-1.5">Score</th>
                    <th className="px-2.5 py-1.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                  {progress.map((p) => (
                    <tr key={p.lo_id}>
                      <td className="px-2.5 py-1.5 font-mono text-[10px]">{p.lo_id}</td>
                      <td className="px-2.5 py-1.5">{p.score}/20</td>
                      <td className="px-2.5 py-1.5">
                        {p.passed ? (
                          <span className="badge-success !text-[9px] !px-1.5 !py-0">Passed</span>
                        ) : (
                          <span className="badge-neutral !text-[9px] !px-1.5 !py-0">Failed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
