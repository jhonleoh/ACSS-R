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
        'rounded-md px-3 py-2 text-sm font-medium ' +
        (active
          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
          : 'border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900')
      }
    >
      {children}
    </button>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div className="text-sm font-semibold">{title}</div>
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
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm text-slate-500 dark:text-slate-400">Admin</div>
            <div className="mt-1 text-2xl font-semibold">Manage ACSS‑R</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Student accounts • Progress monitoring • Curriculum & quizzes • Passing score • Manual locks/unlocks
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-900"
                >
                  {overviewLoading ? 'Refreshing…' : 'Refresh stats'}
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <Card title="Total Students">
                  <div className="text-3xl font-semibold">{overviewLoading ? '…' : overviewStats.totalStudents}</div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Users with role = student</div>
                </Card>

                <Card title="Active Learners">
                  <div className="text-3xl font-semibold">{overviewLoading ? '…' : overviewStats.activeLearners}</div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Students with current_coc {'>'} 1</div>
                </Card>

                <Card title="Global Pass Rate">
                  <div className="text-3xl font-semibold">
                    {overviewLoading ? '…' : `${overviewStats.passRate.toFixed(1)}%`}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Based on {overviewStats.totalProgressDocs} progress record(s)
                  </div>
                  {overviewStats.hardestLoId ? (
                    <div className="mt-3 rounded-md border border-slate-200 p-2 text-xs dark:border-slate-800">
                      Hardest module: <span className="font-mono">{overviewStats.hardestLoId}</span>{' '}
                      ({(overviewStats.hardestLoPassRate ?? 0).toFixed(1)}% pass)
                    </div>
                  ) : (
                    <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">Hardest module: not enough data yet.</div>
                  )}
                </Card>
              </div>
            </>
          ) : null}

          {tab === 'curriculum' || tab === 'quizzes' ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900">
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
                  placeholder="Search by name/email/uid…"
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:focus:ring-slate-700 sm:max-w-md"
                />
                <button
                  onClick={refreshUsers}
                  disabled={usersLoading}
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-900"
                >
                  {usersLoading ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="max-h-[420px] overflow-auto">
                    {usersLoading ? (
                      <div className="p-4 text-sm text-slate-500">Loading…</div>
                    ) : (
                      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                        {filteredUsers.map((u) => (
                          <li key={u.uid} className="p-3">
                            <button
                              className="w-full text-left"
                              onClick={() => loadStudentProgress(u.uid)}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="text-sm font-medium">
                                    {u.profile.displayName || '(No name)'}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">{u.profile.email}</div>
                                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">uid: {u.uid}</div>
                                </div>
                                <div className="text-right text-xs">
                                  <div className="rounded-full border border-slate-200 px-2 py-1 text-[11px] dark:border-slate-800">
                                    {u.profile.role}
                                  </div>
                                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                    current_coc: {u.profile.current_coc ?? 1}
                                  </div>
                                </div>
                              </div>
                            </button>
                          </li>
                        ))}
                        {filteredUsers.length === 0 ? (
                          <li className="p-4 text-sm text-slate-500">No users found.</li>
                        ) : null}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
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
                            className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-900"
                          >
                            Reset password
                          </button>
                          <button
                            disabled={studentBusy}
                            onClick={() => resetAllProgress(selectedUser.uid)}
                            className="rounded-md border border-rose-200 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:border-rose-900/40 dark:text-rose-200 dark:hover:bg-rose-950/30"
                          >
                            Clear progress
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <label className="text-sm">
                          <div className="text-xs text-slate-500 dark:text-slate-400">Manual unlock up to COC</div>
                          <input
                            type="number"
                            defaultValue={selectedUser.profile.manual_unlock_coc ?? ''}
                            min={1}
                            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                            onBlur={(e) => {
                              const v = e.target.value === '' ? undefined : clamp(Number(e.target.value), 1, 999);
                              updateOverrides(selectedUser.uid, { manual_unlock_coc: v as any });
                            }}
                          />
                        </label>
                        <label className="text-sm">
                          <div className="text-xs text-slate-500 dark:text-slate-400">Manual lock down to COC</div>
                          <input
                            type="number"
                            defaultValue={selectedUser.profile.manual_lock_coc ?? ''}
                            min={1}
                            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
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
                          <div className="mt-2 max-h-[240px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
                            <table className="w-full text-left text-sm">
                              <thead className="sticky top-0 bg-white text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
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
                  <div className="text-xs text-slate-500 dark:text-slate-400">Passing percent</div>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={settings.passing_percent}
                    onChange={(e) => setSettings({ passing_percent: clamp(Number(e.target.value), 1, 100) })}
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                  />
                </label>
                <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">Recommended: 75–80%.</div>
                <button
                  onClick={saveSettings}
                  disabled={settingsBusy}
                  className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950"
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
