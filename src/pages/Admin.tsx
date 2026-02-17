import React, { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  adminDeleteAllProgress,
  adminDeleteCurriculumDoc,
  adminDeleteQuizDoc,
  adminGetUserProgress,
  adminListUsers,
  adminUpdateUser,
  adminUpsertCurriculumDoc,
  adminUpsertQuizDoc,
  getAllCurriculumDocs,
  getAppSettings,
  setAppSettings,
} from '../lib/firestore';
import type { AppSettings, CurriculumDoc, ProgressDoc, QuizDoc, UserProfile } from '../lib/types';
import { auth } from '../firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import AdminSeedPage from './AdminSeed';
import { clamp } from '../lib/utils';

type TabKey = 'students' | 'curriculum' | 'quizzes' | 'settings' | 'seed';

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

  // Students
  const [users, setUsers] = useState<Array<{ uid: string; profile: UserProfile }>>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedProgress, setSelectedProgress] = useState<ProgressDoc[] | null>(null);
  const [studentBusy, setStudentBusy] = useState(false);

  // Curriculum
  const [cocDocId, setCocDocId] = useState('coc_1');
  const [currJson, setCurrJson] = useState<string>('');
  const [currBusy, setCurrBusy] = useState(false);

  // Quizzes
  const [quizDocId, setQuizDocId] = useState('coc1_lo1');
  const [quizJson, setQuizJson] = useState<string>('');
  const [quizBusy, setQuizBusy] = useState(false);

  // Settings
  const [settings, setSettings] = useState<AppSettings>({ passing_percent: 75 });
  const [settingsBusy, setSettingsBusy] = useState(false);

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
      await adminUpdateUser(uid, patch);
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

  const loadCurriculum = async () => {
    setCurrBusy(true);
    try {
      const all = await getAllCurriculumDocs();
      const found = all.find((d) => d.id === cocDocId);
      if (!found) {
        setCurrJson('');
        push('COC doc not found. You can create it by saving JSON below.', 'info');
      } else {
        setCurrJson(JSON.stringify(found.data, null, 2));
      }
    } catch (err: any) {
      push(err?.message ?? 'Could not load curriculum.', 'error');
    } finally {
      setCurrBusy(false);
    }
  };

  const saveCurriculum = async () => {
    setCurrBusy(true);
    try {
      const data = JSON.parse(currJson) as CurriculumDoc;
      const n = Number(cocDocId.replace('coc_', ''));
      if (!Number.isFinite(n) || n <= 0) throw new Error('Invalid COC id (use coc_1, coc_2, ...)');
      await adminUpsertCurriculumDoc(n, data);
      push('Curriculum saved.', 'success');
    } catch (err: any) {
      push(err?.message ?? 'Could not save curriculum (check JSON).', 'error');
    } finally {
      setCurrBusy(false);
    }
  };

  const deleteCurriculum = async () => {
    setCurrBusy(true);
    try {
      const n = Number(cocDocId.replace('coc_', ''));
      if (!Number.isFinite(n) || n <= 0) throw new Error('Invalid COC id');
      await adminDeleteCurriculumDoc(n);
      push('Curriculum deleted.', 'success');
      setCurrJson('');
    } catch (err: any) {
      push(err?.message ?? 'Could not delete curriculum.', 'error');
    } finally {
      setCurrBusy(false);
    }
  };

  const loadQuiz = async () => {
    setQuizBusy(true);
    try {
      // read via doc fetch using existing helper by parsing quizDocId
      // quizDocId format: coc1_lo1
      const m = quizDocId.match(/^coc(\d+)_(lo\d+)$/);
      if (!m) throw new Error('Invalid quiz id (use coc1_lo1, coc2_lo2, ...)');
      const coc = Number(m[1]);
      const lo = m[2];
      // We don't have a direct read-by-id helper, but quizzes are read by getQuizDoc.
      const { getQuizDoc } = await import('../lib/firestore');
      const q = await getQuizDoc(coc, lo);
      if (!q) {
        setQuizJson('');
        push('Quiz doc not found. You can create it by saving JSON below.', 'info');
      } else {
        setQuizJson(JSON.stringify(q, null, 2));
      }
    } catch (err: any) {
      push(err?.message ?? 'Could not load quiz.', 'error');
    } finally {
      setQuizBusy(false);
    }
  };

  const saveQuiz = async () => {
    setQuizBusy(true);
    try {
      const data = JSON.parse(quizJson) as QuizDoc;
      const m = quizDocId.match(/^coc(\d+)_(lo\d+)$/);
      if (!m) throw new Error('Invalid quiz id (use coc1_lo1, coc2_lo2, ...)');
      const coc = Number(m[1]);
      const lo = m[2];
      await adminUpsertQuizDoc(coc, lo, data);
      push('Quiz saved.', 'success');
    } catch (err: any) {
      push(err?.message ?? 'Could not save quiz (check JSON).', 'error');
    } finally {
      setQuizBusy(false);
    }
  };

  const deleteQuiz = async () => {
    setQuizBusy(true);
    try {
      const m = quizDocId.match(/^coc(\d+)_(lo\d+)$/);
      if (!m) throw new Error('Invalid quiz id');
      const coc = Number(m[1]);
      const lo = m[2];
      await adminDeleteQuizDoc(coc, lo);
      push('Quiz deleted.', 'success');
      setQuizJson('');
    } catch (err: any) {
      push(err?.message ?? 'Could not delete quiz.', 'error');
    } finally {
      setQuizBusy(false);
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
            <TabButton active={tab === 'students'} onClick={() => setTab('students')}>Students</TabButton>
            <TabButton active={tab === 'curriculum'} onClick={() => setTab('curriculum')}>Curriculum</TabButton>
            <TabButton active={tab === 'quizzes'} onClick={() => setTab('quizzes')}>Quizzes</TabButton>
            <TabButton active={tab === 'settings'} onClick={() => setTab('settings')}>Settings</TabButton>
            <TabButton active={tab === 'seed'} onClick={() => setTab('seed')}>Seeder</TabButton>
          </div>
        </div>

        <div className="mt-6 grid gap-4">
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
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <label className="text-sm">
                  <div className="text-xs text-slate-500 dark:text-slate-400">COC document id</div>
                  <input
                    value={cocDocId}
                    onChange={(e) => setCocDocId(e.target.value)}
                    placeholder="coc_1"
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950 sm:w-48"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={loadCurriculum}
                    disabled={currBusy}
                    className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-900"
                  >
                    {currBusy ? 'Working…' : 'Load'}
                  </button>
                  <button
                    onClick={saveCurriculum}
                    disabled={currBusy}
                    className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950"
                  >
                    Save
                  </button>
                  <button
                    onClick={deleteCurriculum}
                    disabled={currBusy}
                    className="rounded-md border border-rose-200 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:border-rose-900/40 dark:text-rose-200 dark:hover:bg-rose-950/30"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <textarea
                value={currJson}
                onChange={(e) => setCurrJson(e.target.value)}
                placeholder={
                  '{\n  "title": "Install and Configure Computer Systems",\n  "learning_outcomes": [\n    {\n      "lo_id": "lo1",\n      "title": "Assemble Hardware",\n      "video_id": "dQw4w9WgXcQ",\n      "content_text": "Markdown here",\n      "image_url": "https://i.imgur.com/..."\n    }\n  ]\n}'
                }
                className="mt-4 h-[420px] w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:focus:ring-slate-700"
              />

              <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Store only YouTube video IDs and external image URLs (Imgur/Drive). No uploads needed.
              </div>
            </Card>
          ) : null}

          {tab === 'quizzes' ? (
            <Card title="Create / Edit / Delete quizzes & questions">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <label className="text-sm">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Quiz document id</div>
                  <input
                    value={quizDocId}
                    onChange={(e) => setQuizDocId(e.target.value)}
                    placeholder="coc1_lo1"
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950 sm:w-48"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={loadQuiz}
                    disabled={quizBusy}
                    className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-900"
                  >
                    {quizBusy ? 'Working…' : 'Load'}
                  </button>
                  <button
                    onClick={saveQuiz}
                    disabled={quizBusy}
                    className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950"
                  >
                    Save
                  </button>
                  <button
                    onClick={deleteQuiz}
                    disabled={quizBusy}
                    className="rounded-md border border-rose-200 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:border-rose-900/40 dark:text-rose-200 dark:hover:bg-rose-950/30"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <textarea
                value={quizJson}
                onChange={(e) => setQuizJson(e.target.value)}
                placeholder={
                  '{\n  "questions": [\n    {\n      "q_text": "Which port is used for LAN?",\n      "options": ["HDMI", "RJ45", "VGA", "USB"],\n      "correct_index": 1\n    }\n  ]\n}'
                }
                className="mt-4 h-[420px] w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:focus:ring-slate-700"
              />

              <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Requirement: 20 questions per LO. Use <code>correct_index</code> (0-based) for validation.
              </div>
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
