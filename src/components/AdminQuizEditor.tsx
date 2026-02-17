import { useEffect, useMemo, useState } from 'react';
import type { CurriculumDoc, QuizDoc } from '../lib/types';
import { adminDeleteQuizDoc, adminUpsertQuizDoc, getAllCurriculumDocs, getQuizDoc } from '../lib/firestore';

type ToastFn = (msg: string, type?: 'success' | 'error' | 'info') => void;
type Props = {
  push: ToastFn;
  selectedCocId: string;
  onSelectCocId: (id: string) => void;
  onOpenCurriculum?: () => void;
};

function cocNumberFromId(id: string) {
  const n = Number(String(id).replace('coc_', ''));
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function emptyQuiz(): QuizDoc {
  return { questions: [] } as any;
}

export default function AdminQuizEditor({ push, selectedCocId, onSelectCocId, onOpenCurriculum }: Props) {
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [cocs, setCocs] = useState<Array<{ id: string; data: CurriculumDoc }>>([]);
  const [selectedLoId, setSelectedLoId] = useState<string>('');
  const [quiz, setQuiz] = useState<QuizDoc | null>(null);

  const selectedCocNumber = useMemo(() => cocNumberFromId(selectedCocId || 'coc_1'), [selectedCocId]);

  const loOptions = useMemo(() => {
    const coc = cocs.find((c) => c.id === selectedCocId);
    const los = Array.isArray((coc?.data as any)?.learning_outcomes) ? ((coc?.data as any).learning_outcomes as any[]) : [];
    return los.map((lo) => ({ lo_id: String(lo.lo_id ?? ''), title: String(lo.title ?? '') })).filter((x) => x.lo_id);
  }, [cocs, selectedCocId]);

  const refreshCurriculum = async () => {
    setCatalogLoading(true);
    try {
      const list = await getAllCurriculumDocs();
      setCocs(list);

      if (!selectedCocId && list.length) {
        onSelectCocId(list[0].id);
      } else if (selectedCocId && list.length && !list.some((c) => c.id === selectedCocId)) {
        onSelectCocId(list[0].id);
      } else if (list.length === 0 && selectedCocId) {
        onSelectCocId('');
      }
    } catch (e: any) {
      push(e?.message ?? 'Could not load curriculum.', 'error');
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    refreshCurriculum();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loOptions.length === 0) {
      if (selectedLoId) setSelectedLoId('');
      setQuiz(null);
      return;
    }

    if (!loOptions.some((lo) => lo.lo_id === selectedLoId)) {
      setSelectedLoId(loOptions[0].lo_id);
    }
  }, [loOptions, selectedLoId]);

  const loadQuiz = async () => {
    if (!selectedLoId) return;
    setQuizLoading(true);
    try {
      const data = await getQuizDoc(selectedCocNumber, selectedLoId);
      setQuiz(data ? (JSON.parse(JSON.stringify(data)) as QuizDoc) : emptyQuiz());
      if (!data) {
        push('No quiz yet for this LO. Add questions then save.', 'info');
      }
    } catch (e: any) {
      push(e?.message ?? 'Could not load quiz.', 'error');
    } finally {
      setQuizLoading(false);
    }
  };

  useEffect(() => {
    const loExists = loOptions.some((lo) => lo.lo_id === selectedLoId);
    if (selectedCocId && selectedLoId && loExists) {
      loadQuiz();
    } else {
      setQuiz(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCocId, selectedLoId, loOptions]);

  const save = async () => {
    if (!quiz || !selectedLoId) return;
    setSaving(true);
    try {
      await adminUpsertQuizDoc(selectedCocNumber, selectedLoId, quiz);
      push('Quiz saved.', 'success');
    } catch (e: any) {
      push(e?.message ?? 'Could not save quiz.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    if (!selectedLoId) return;
    if (!confirm(`Delete quiz for COC ${selectedCocNumber} / ${selectedLoId}? This cannot be undone.`)) return;
    setSaving(true);
    try {
      await adminDeleteQuizDoc(selectedCocNumber, selectedLoId);
      setQuiz(emptyQuiz());
      push('Quiz deleted.', 'success');
    } catch (e: any) {
      push(e?.message ?? 'Could not delete quiz.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const questions = useMemo(() => (Array.isArray((quiz as any)?.questions) ? ((quiz as any).questions as any[]) : []), [quiz]);

  const updateQ = (idx: number, patch: any) => {
    if (!quiz) return;
    const qs = [...questions];
    qs[idx] = { ...(qs[idx] ?? {}), ...patch };
    setQuiz({ ...(quiz as any), questions: qs });
  };

  const addQ = () => {
    if (!quiz) return;
    const qs = [...questions];
    qs.push({ q_text: '', options: ['', '', '', ''], correct_index: 0 });
    setQuiz({ ...(quiz as any), questions: qs });
  };

  const removeQ = (idx: number) => {
    if (!quiz) return;
    const qs = [...questions];
    qs.splice(idx, 1);
    setQuiz({ ...(quiz as any), questions: qs });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold">Competencies (COC)</div>
          <button
            onClick={refreshCurriculum}
            disabled={catalogLoading}
            className="rounded-md border border-slate-200 px-2 py-1 text-xs hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-900"
          >
            Refresh
          </button>
        </div>

        <div className="mt-3 max-h-[420px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
          {catalogLoading ? (
            <div className="p-3 text-sm text-slate-500">Loading…</div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {cocs.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => onSelectCocId(c.id)}
                    className={`w-full px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-900 ${
                      selectedCocId === c.id ? 'bg-slate-50 dark:bg-slate-900' : ''
                    }`}
                  >
                    <div className="font-medium">{c.id}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{c.data?.title}</div>
                  </button>
                </li>
              ))}
              {cocs.length === 0 ? <li className="p-3 text-sm text-slate-500">No COCs yet.</li> : null}
            </ul>
          )}
        </div>

        {onOpenCurriculum ? (
          <button
            onClick={onOpenCurriculum}
            className="mt-3 w-full rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
          >
            Create another COC
          </button>
        ) : null}
      </div>

      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        {!selectedCocId ? (
          <div className="text-sm text-slate-500">Select a COC to manage quizzes.</div>
        ) : loOptions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-800">
            This COC has no Learning Outcomes yet. Add LO entries in Curriculum first.
            {onOpenCurriculum ? (
              <button
                onClick={onOpenCurriculum}
                className="mt-3 inline-flex rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
              >
                Open Curriculum
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-wrap gap-2">
                <div className="rounded-md border border-slate-200 px-3 py-2 text-sm dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Editing COC</div>
                  <div className="font-medium">{selectedCocId}</div>
                </div>
                <label className="text-sm">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Learning Outcome</div>
                  <select
                    value={selectedLoId}
                    onChange={(e) => setSelectedLoId(e.target.value)}
                    className="mt-1 w-64 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                  >
                    {loOptions.map((lo) => (
                      <option key={lo.lo_id} value={lo.lo_id}>
                        {lo.lo_id} — {lo.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={del}
                  disabled={saving || !selectedLoId}
                  className="rounded-md border border-rose-200 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:border-rose-900/40 dark:text-rose-200 dark:hover:bg-rose-950/30"
                >
                  Delete quiz
                </button>
                <button
                  onClick={save}
                  disabled={saving || !selectedLoId}
                  className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950"
                >
                  {saving ? 'Saving…' : 'Save quiz'}
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Questions</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Target: 20 items per LO</div>
              </div>
              <button
                onClick={addQ}
                disabled={!quiz}
                className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-900"
              >
                Add question
              </button>
            </div>

            {quizLoading ? (
              <div className="mt-3 text-sm text-slate-500">Loading quiz…</div>
            ) : !quiz ? (
              <div className="mt-3 text-sm text-slate-500">Select a Learning Outcome.</div>
            ) : questions.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-800">
                No questions yet. Click “Add question”.
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {questions.map((q, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-medium">Question {idx + 1}</div>
                      <button
                        onClick={() => removeQ(idx)}
                        className="rounded-md border border-rose-200 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50 dark:border-rose-900/40 dark:text-rose-200 dark:hover:bg-rose-950/30"
                      >
                        Remove
                      </button>
                    </div>

                    <label className="mt-2 block text-sm">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Question text</div>
                      <textarea
                        rows={2}
                        value={q?.q_text ?? ''}
                        onChange={(e) => updateQ(idx, { q_text: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                      />
                    </label>

                    <div className="mt-3 grid gap-2 md:grid-cols-2">
                      {[0, 1, 2, 3].map((oi) => (
                        <label key={oi} className="text-sm">
                          <div className="text-xs text-slate-500 dark:text-slate-400">Option {oi + 1}</div>
                          <input
                            value={(q?.options?.[oi] ?? '') as string}
                            onChange={(e) => {
                              const opts = Array.isArray(q?.options) ? [...q.options] : ['', '', '', ''];
                              while (opts.length < 4) opts.push('');
                              opts[oi] = e.target.value;
                              updateQ(idx, { options: opts });
                            }}
                            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                          />
                        </label>
                      ))}
                    </div>

                    <label className="mt-3 inline-block text-sm">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Correct answer</div>
                      <select
                        value={Number(q?.correct_index ?? 0)}
                        onChange={(e) => updateQ(idx, { correct_index: Number(e.target.value) })}
                        className="mt-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                      >
                        <option value={0}>Option 1</option>
                        <option value={1}>Option 2</option>
                        <option value={2}>Option 3</option>
                        <option value={3}>Option 4</option>
                      </select>
                    </label>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
