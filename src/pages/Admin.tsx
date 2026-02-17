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

type TabKey = 'overview' | 'students' | 'curriculum' | 'quizzes' | 'settings' | 'seed';
type OverviewStats = {
  totalStudents: number;
  activeLearners: number;
  passRate: number;
  hardestLoId: string | null;
  hardestLoPassRate: number | null;
  totalProgressDocs: number;
};

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        'shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-all ' +
        (active
          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
          : 'text-slate-500 hover:text-slate-700 active:bg-white/50 dark:text-slate-400 dark:hover:text-slate-200 dark:active:bg-slate-700/50')
      }
    >
      {children}
    </button>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="animate-fade-in rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800/60 dark:bg-slate-900 sm:p-5">
      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export default function AdminPage() {
  const { profile, loading } = useAuth();
  const { push } = useToast();

  const [tab, setTab] = useState<TabKey>('students');
  const [selectedContentCocId, setSelectedContentCocId] = useState<string>('');

  // Students
  const [users, setUsers] = useState<Array<{ uid: string; profile: UserProfile }>>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedProgress, setSelectedProgress] = useState<ProgressDoc[] | null>(null);
  const [studentBusy, setStudentBusy] = useState(false);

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
      // Show students first
      list.sort((a, b) => (a.profile.role === b.profile.role ? 0 : a.profile.role === 'student' ? -1 : 1));
      setUsers(list);
    } catch (err: any) {
      push(err?.message ?? 'Could not load users. Update Firestore rules to allow admin read.', 'error');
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
    try {
      const prog = await adminGetUserProgress(uid);
      prog.sort((a, b) => (a.lo_id ?? '').localeCompare(b.lo_id ?? ''));
      setSelectedProgress(prog);
    } catch (err: any) {
      push(err?.message ?? 'Could not load student progress.', 'error');
    }
  };

  const sendReset = async (email: string) => {
    setStudentBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      push(`Password reset email sent to ${email}`, 'success');
    } catch (err: any) {
      push(err?.message ?? 'Could not send reset email.', 'error');
    } finally {
      setStudentBusy(false);
    }
  };

  const updateOverrides = async (uid: string, patch: Partial<UserProfile>) => {
    setStudentBusy(true);
    try {
      // Keep current_coc in sync with admin overrides so the UI (and student experience) reflects the change.
      const existing = users.find((u) => u.uid === uid)?.profile;
      const current = Number(existing?.current_coc ?? 1);
      const mu = patch.manual_unlock_coc;
      const ml = patch.manual_lock_coc;
      const next: Partial<UserProfile> = { ...patch };

      // If admin manually unlocks a higher COC, bump current_coc up as well.
      if (typeof mu === 'number' && Number.isFinite(mu) && mu > current) {
        next.current_coc = mu;
      }
      // If admin manually locks down to a lower COC, clamp current_coc down as well.
      if (typeof ml === 'number' && Number.isFinite(ml) && ml < (next.current_coc ?? current)) {
        next.current_coc = ml;
      }

      await adminUpdateUser(uid, next);
      push('Student updated.', 'success');
      await refreshUsers();
    } catch (err: any) {
      push(err?.message ?? 'Could not update student.', 'error');
    } finally {
      setStudentBusy(false);
    }
  };

  const resetAllProgress = async (uid: string) => {
    setStudentBusy(true);
    try {
      await adminDeleteAllProgress(uid);
      push('Progress cleared.', 'success');
      await loadStudentProgress(uid);
    } catch (err: any) {
      push(err?.message ?? 'Could not clear progress.', 'error');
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
    } catch (err: any) {
      push(err?.message ?? 'Could not save settings.', 'error');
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
    if (tab === 'overview') {
      loadOverviewStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, users]);

  if (loading) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <LoadingSpinner label="Loading admin…" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              Admin Panel
            </div>
            <h1 className="mt-2 text-xl font-bold text-slate-800 dark:text-slate-100 sm:text-2xl">Manage ACSS‑R</h1>
            <p className="mt-1 hidden text-xs text-slate-400 dark:text-slate-500 sm:block">
              Student accounts • Progress monitoring • Curriculum & quizzes • Settings
            </p>
          </div>
        </div>

        {/* Horizontally scrollable tabs */}
        <div className="-mx-4 mt-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
          <div className="inline-flex min-w-full items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800 sm:min-w-0">
            <TabButton active={tab === 'overview'} onClick={() => setTab('overview')}>Overview</TabButton>
            <TabButton active={tab === 'students'} onClick={() => setTab('students')}>Students</TabButton>
            <TabButton active={tab === 'curriculum'} onClick={() => setTab('curriculum')}>Curriculum</TabButton>
            <TabButton active={tab === 'quizzes'} onClick={() => setTab('quizzes')}>Quizzes</TabButton>
            <TabButton active={tab === 'settings'} onClick={() => setTab('settings')}>Settings</TabButton>
            <TabButton active={tab === 'seed'} onClick={() => setTab('seed')}>Seeder</TabButton>
          </div>
        </div>

        <div className="mt-6 grid gap-4">
          {tab === 'overview' ? (
            <>
              <div className="flex justify-end">
                <button
                  onClick={loadOverviewStats}
                  disabled={overviewLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 active:bg-slate-300 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                >
                  <svg className={`h-3.5 w-3.5 ${overviewLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                  {overviewLoading ? 'Refreshing…' : 'Refresh stats'}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/60 bg-gradient-to-br from-white to-slate-50 p-5 dark:border-slate-800/60 dark:from-slate-900 dark:to-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    </div>
                    <div className="text-sm font-medium text-indigo-600 dark:text-indigo-400">Total Students</div>
                  </div>
                  <div className="mt-3 text-3xl font-bold text-slate-800 dark:text-slate-100">{overviewLoading ? '…' : overviewStats.totalStudents}</div>
                  <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">Registered students</div>
                </div>

                <div className="rounded-2xl border border-slate-200/60 bg-gradient-to-br from-white to-slate-50 p-5 dark:border-slate-800/60 dark:from-slate-900 dark:to-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
                    </div>
                    <div className="text-sm font-medium text-violet-600 dark:text-violet-400">Active Learners</div>
                  </div>
                  <div className="mt-3 text-3xl font-bold text-slate-800 dark:text-slate-100">{overviewLoading ? '…' : overviewStats.activeLearners}</div>
                  <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">Progressed past COC 1</div>
                </div>

                <div className="rounded-2xl border border-slate-200/60 bg-gradient-to-br from-white to-slate-50 p-5 sm:col-span-2 md:col-span-1 dark:border-slate-800/60 dark:from-slate-900 dark:to-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    </div>
                    <div className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Global Pass Rate</div>
                  </div>
                  <div className="mt-3 text-3xl font-bold text-slate-800 dark:text-slate-100">
                    {overviewLoading ? '…' : `${overviewStats.passRate.toFixed(1)}%`}
                  </div>
                  <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                    Based on {overviewStats.totalProgressDocs} record(s)
                  </div>
                  {overviewStats.hardestLoId ? (
                    <div className="mt-3 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                      Hardest module: <span className="font-mono font-medium">{overviewStats.hardestLoId}</span>{' '}
                      ({(overviewStats.hardestLoPassRate ?? 0).toFixed(1)}% pass)
                    </div>
                  ) : (
                    <div className="mt-3 text-xs text-slate-400 dark:text-slate-500">Hardest module: not enough data yet.</div>
                  )}
                </div>
              </div>
            </>
          ) : null}

          {tab === 'curriculum' || tab === 'quizzes' ? (
            <div className="rounded-xl bg-indigo-50/60 px-4 py-2.5 text-sm text-indigo-800 dark:bg-indigo-950/30 dark:text-indigo-200">
              Managing content for:{' '}
              <span className="font-semibold">{selectedContentCocId || 'Select a COC from the list'}</span>
            </div>
          ) : null}

          {tab === 'students' ? (
            <Card title="View & manage student accounts">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, email, or UID…"
                  className="input-field sm:max-w-md"
                />
                <button
                  onClick={refreshUsers}
                  disabled={usersLoading}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 active:bg-slate-300 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                >
                  <svg className={`h-3.5 w-3.5 ${usersLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                  {usersLoading ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/60 bg-white dark:border-slate-800/60 dark:bg-slate-800/50">
                  <div className="max-h-[420px] overflow-auto">
                    {usersLoading ? (
                      <div className="p-4 text-sm text-slate-500">Loading…</div>
                    ) : (
                      <ul>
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
                                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                                  isSelected
                                    ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                                    : 'hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20'
                                }`}
                                onClick={() => loadStudentProgress(u.uid)}
                              >
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-bold text-white">
                                  {initials}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                                    {u.profile.displayName || '(No name)'}
                                  </div>
                                  <div className="truncate text-xs text-slate-400 dark:text-slate-500">{u.profile.email}</div>
                                </div>
                                <div className="shrink-0 text-right text-xs">
                                  <div className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                    u.profile.role === 'admin'
                                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                  }`}>
                                    {u.profile.role}
                                  </div>
                                  <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                                    COC {u.profile.current_coc ?? 1}
                                  </div>
                                </div>
                              </button>
                            </li>
                          );
                        })}
                        {filteredUsers.length === 0 ? (
                          <li className="p-4 text-sm text-slate-500">No users found.</li>
                        ) : null}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/60 bg-white p-4 dark:border-slate-800/60 dark:bg-slate-800/50 sm:p-5">
                  {!selectedUser ? (
                    <div className="text-sm text-slate-500">Select a student to view details.</div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold">{selectedUser.profile.displayName}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{selectedUser.profile.email}</div>
                          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">uid: {selectedUser.uid}</div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            disabled={studentBusy}
                            onClick={() => sendReset(selectedUser.profile.email)}
                            className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                          >
                            Reset password
                          </button>
                          <button
                            disabled={studentBusy}
                            onClick={() => resetAllProgress(selectedUser.uid)}
                            className="rounded-xl px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/30"
                          >
                            Clear progress
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <label className="text-sm">
                          <div className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">Manual unlock up to COC</div>
                          <input
                            type="number"
                            defaultValue={selectedUser.profile.manual_unlock_coc ?? ''}
                            min={1}
                            className="input-field"
                            onBlur={(e) => {
                              const v = e.target.value === '' ? undefined : clamp(Number(e.target.value), 1, 999);
                              updateOverrides(selectedUser.uid, { manual_unlock_coc: v as any });
                            }}
                          />
                        </label>
                        <label className="text-sm">
                          <div className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">Manual lock down to COC</div>
                          <input
                            type="number"
                            defaultValue={selectedUser.profile.manual_lock_coc ?? ''}
                            min={1}
                            className="input-field"
                            onBlur={(e) => {
                              const v = e.target.value === '' ? undefined : clamp(Number(e.target.value), 1, 999);
                              updateOverrides(selectedUser.uid, { manual_lock_coc: v as any });
                            }}
                          />
                        </label>
                      </div>

                      <div className="mt-4">
                        <div className="text-sm font-semibold">Progress</div>
                        {!selectedProgress ? (
                          <div className="mt-2 text-sm text-slate-500">Loading progress…</div>
                        ) : selectedProgress.length === 0 ? (
                          <div className="mt-2 text-sm text-slate-500">No progress yet.</div>
                        ) : (
                          <>
                            {/* Desktop table */}
                            <div className="mt-2 hidden max-h-[240px] overflow-auto rounded-xl bg-slate-50 dark:bg-slate-800/50 md:block">
                              <table className="w-full text-left text-sm">
                                <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                                  <tr>
                                    <th className="px-3 py-2">LO</th>
                                    <th className="px-3 py-2">Score</th>
                                    <th className="px-3 py-2">Passed</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                  {selectedProgress.map((p) => (
                                    <tr key={p.lo_id}>
                                      <td className="px-3 py-2 font-mono text-xs">{p.lo_id}</td>
                                      <td className="px-3 py-2">{p.score}</td>
                                      <td className="px-3 py-2">{p.passed ? '✅' : '—'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {/* Mobile card list */}
                            <div className="mt-2 max-h-[320px] space-y-2 overflow-auto md:hidden">
                              {selectedProgress.map((p) => (
                                <div
                                  key={p.lo_id}
                                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-mono text-xs font-medium text-slate-800 dark:text-slate-100">{p.lo_id}</span>
                                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                      p.passed
                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                        : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                                    }`}>
                                      {p.passed ? 'Passed' : 'Not passed'}
                                    </span>
                                  </div>
                                  <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                                    Score: <span className="font-semibold">{p.score}</span>/20
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Note: “Reset password” sends a standard Firebase password-reset email to the student.
              </div>
            </Card>
          ) : null}

          {tab === 'curriculum' ? (
            <Card title="Create / Edit / Delete competencies (COC), learning outcomes, and learning materials">
              <AdminCurriculumEditor
                push={push}
                selectedCocId={selectedContentCocId}
                onSelectCocId={setSelectedContentCocId}
              />
            </Card>
          ) : null}

          {tab === 'quizzes' ? (
            <Card title="Create / Edit / Delete quizzes & questions">
              <AdminQuizEditor
                push={push}
                selectedCocId={selectedContentCocId}
                onSelectCocId={setSelectedContentCocId}
                onOpenCurriculum={() => setTab('curriculum')}
              />
            </Card>
          ) : null}

          {tab === 'settings' ? (
            <Card title="Set passing score (75–80%)">
              <div className="max-w-md">
                <label className="text-sm">
                  <div className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">Passing percent</div>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={settings.passing_percent}
                    onChange={(e) => setSettings({ passing_percent: clamp(Number(e.target.value), 1, 100) })}
                    className="input-field"
                  />
                </label>
                <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">Recommended: 75–80%.</div>
                <button
                  onClick={saveSettings}
                  disabled={settingsBusy}
                  className="mt-4 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
                >
                  {settingsBusy ? 'Saving…' : 'Save settings'}
                </button>
              </div>
            </Card>
          ) : null}

          {tab === 'seed' ? (
            <AdminSeedPage embedded />
          ) : null}
        </div>
      </main>
    </div>
  );
}
