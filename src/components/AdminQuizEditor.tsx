import { useEffect, useMemo, useState } from 'react';
import type { CurriculumDoc, QuizDoc } from '../lib/types';
import { adminDeleteQuizDoc, adminUpsertQuizDoc, getAllCurriculumDocs, getQuizDoc } from '../lib/firestore';

type ToastFn = (msg: string, type?: 'success' | 'error' | 'info') => void;

function cocNumberFromId(id: string) {
  const n = Number(String(id).replace('coc_', ''));
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function emptyQuiz(): QuizDoc {
  return { questions: [] } as any;
}

export default function AdminQuizEditor({ push }: { push: ToastFn }) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [cocs, setCocs] = useState<Array<{ id: string; data: CurriculumDoc }>>([]);
  const [selectedCocId, setSelectedCocId] = useState<string>('');
  const [selectedLoId, setSelectedLoId] = useState<string>('');
  const [quiz, setQuiz] = useState<QuizDoc | null>(null);

  const selectedCocNumber = useMemo(() => cocNumberFromId(selectedCocId || 'coc_1'), [selectedCocId]);

  const loOptions = useMemo(() => {
    const coc = cocs.find((c) => c.id === selectedCocId);
    const los = Array.isArray((coc?.data as any)?.learning_outcomes) ? ((coc?.data as any).learning_outcomes as any[]) : [];
    return los.map((lo) => ({ lo_id: String(lo.lo_id ?? ''), title: String(lo.title ?? '') })).filter((x) => x.lo_id);
  }, [cocs, selectedCocId]);

  const refreshCurriculum = async () => {
    setLoading(true);
    try {
      const list = await getAllCurriculumDocs();
      setCocs(list);
      if (!selectedCocId && list.length) {
        setSelectedCocId(list[0].id);
      }
    } catch (e: any) {
      push(e?.message ?? 'Could not load curriculum.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshCurriculum();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Auto-select first LO when changing COC
    if (!selectedCocId) return;
    const first = loOptions[0]?.lo_id;
    if (first && selectedLoId !== first) {
      setSelectedLoId(first);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCocId, loOptions.length]);

  const loadQuiz = async () => {
    if (!selectedLoId) return;
    setLoading(true);
    try {
      const data = await getQuizDoc(selectedCocNumber, selectedLoId);
      setQuiz(data ? (JSON.parse(JSON.stringify(data)) as QuizDoc) : emptyQuiz());
      push(data ? 'Quiz loaded.' : 'No quiz yet — you can create one and save.', data ? 'info' : 'info');
    } catch (e: any) {
      push(e?.message ?? 'Could not load quiz.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCocId && selectedLoId) {
      loadQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCocId, selectedLoId]);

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
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <label className="text-sm">
            <div className="text-xs text-slate-500 dark:text-slate-400">COC</div>
            <select
              value={selectedCocId}
              onChange={(e) => setSelectedCocId(e.target.value)}
              className="mt-1 w-44 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
            >
              {cocs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <div className="text-xs text-slate-500 dark:text-slate-400">Learning Outcome</div>
            <select
              value={selectedLoId}
              onChange={(e) => setSelectedLoId(e.target.value)}
              className="mt-1 w-56 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
            >
              {loOptions.map((lo) => (
                <option key={lo.lo_id} value={lo.lo_id}>
                  {lo.lo_id} — {lo.title}
                </option>
              ))}
              {loOptions.length === 0 ? <option value="">No LOs (create in Curriculum)</option> : null}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={refreshCurriculum}
            disabled={loading}
            className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:hover:bg-slate-900"
          >
            Refresh
          </button>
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

      {!quiz ? (
        <div className="mt-3 text-sm text-slate-500">Loading…</div>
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
    </div>
  );
}
