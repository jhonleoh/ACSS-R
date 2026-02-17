import { useEffect, useMemo, useState } from 'react';
import type { CurriculumDoc, QuizDoc, QuizQuestion } from '../lib/types';
import { adminDeleteQuizDoc, adminUpsertQuizDoc, getAllCurriculumDocs, getQuizDoc } from '../lib/firestore';
import { hashAnswer } from '../lib/utils';

type ToastFn = (msg: string, type?: 'success' | 'error' | 'info') => void;
type Props = {
  push: ToastFn;
  selectedCocId: string;
  onSelectCocId: (id: string) => void;
  onOpenCurriculum?: () => void;
};

type CurriculumListItem = { id: string; data: CurriculumDoc };

function cocNumberFromId(id: string) {
  const n = Number(String(id).replace('coc_', ''));
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function clampOptionIndex(index: number) {
  return Math.max(0, Math.min(3, index));
}

function ensureOptionCount(options: string[]) {
  const next = [...options];
  while (next.length < 4) next.push('');
  return next.slice(0, 4);
}

function getCorrectIndex(question: QuizQuestion): number {
  const byHash = question.options.findIndex((option) => hashAnswer(option) === question.correct_hash);
  if (byHash >= 0) return byHash;
  if (typeof question.correct_index === 'number' && Number.isFinite(question.correct_index)) {
    return clampOptionIndex(question.correct_index);
  }
  return 0;
}

function normalizeQuestion(question: QuizQuestion): QuizQuestion {
  const options = ensureOptionCount(Array.isArray(question.options) ? question.options : []);
  const index = getCorrectIndex({ ...question, options });
  return {
    q_text: question.q_text ?? '',
    options,
    correct_hash: hashAnswer(options[index] ?? ''),
  };
}

function emptyQuiz(): QuizDoc {
  return { questions: [] };
}

export default function AdminQuizEditor({ push, selectedCocId, onSelectCocId, onOpenCurriculum }: Props) {
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [cocs, setCocs] = useState<CurriculumListItem[]>([]);
  const [selectedLoId, setSelectedLoId] = useState<string>('');
  const [quiz, setQuiz] = useState<QuizDoc | null>(null);

  const selectedCocNumber = useMemo(() => cocNumberFromId(selectedCocId || 'coc_1'), [selectedCocId]);

  const loOptions = useMemo(() => {
    const coc = cocs.find((c) => c.id === selectedCocId);
    if (!coc) return [];
    return coc.data.learning_outcomes
      .map((lo) => ({ lo_id: lo.lo_id, title: lo.title }))
      .filter((lo) => Boolean(lo.lo_id));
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
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Could not load curriculum.';
      push(message, 'error');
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
      const normalized = data
        ? {
            questions: (Array.isArray(data.questions) ? data.questions : []).map((q) => normalizeQuestion(q)),
          }
        : emptyQuiz();
      setQuiz(normalized);
      if (!data) {
        push('No quiz yet for this LO. Add questions then save.', 'info');
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Could not load quiz.';
      push(message, 'error');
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
      const sanitized: QuizDoc = {
        questions: quiz.questions.map((q) => ({
          q_text: q.q_text,
          options: ensureOptionCount(q.options),
          correct_hash: q.correct_hash,
        })),
      };
      await adminUpsertQuizDoc(selectedCocNumber, selectedLoId, sanitized);
      push('Quiz saved.', 'success');
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Could not save quiz.';
      push(message, 'error');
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
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Could not delete quiz.';
      push(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const questions = useMemo(() => (quiz ? quiz.questions : []), [quiz]);

  const updateQ = (idx: number, patch: Partial<QuizQuestion>) => {
    setQuiz((prev) => {
      if (!prev) return prev;
      const qs = [...prev.questions];
      const current = qs[idx] ?? normalizeQuestion({ q_text: '', options: ['', '', '', ''], correct_hash: hashAnswer('') });
      qs[idx] = normalizeQuestion({ ...current, ...patch });
      return { ...prev, questions: qs };
    });
  };

  const addQ = () => {
    setQuiz((prev) => {
      if (!prev) return prev;
      const qs = [...prev.questions];
      qs.push(normalizeQuestion({ q_text: '', options: ['', '', '', ''], correct_hash: hashAnswer('') }));
      return { ...prev, questions: qs };
    });
  };

  const removeQ = (idx: number) => {
    setQuiz((prev) => {
      if (!prev) return prev;
      const qs = [...prev.questions];
      qs.splice(idx, 1);
      return { ...prev, questions: qs };
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <div className="rounded-2xl bg-white p-3 shadow-lg shadow-slate-200/50 dark:bg-slate-900 dark:shadow-slate-900/30">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Competencies (COC)</div>
          <button
            onClick={refreshCurriculum}
            disabled={catalogLoading}
            className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            Refresh
          </button>
        </div>

        <div className="mt-3 max-h-[420px] overflow-auto rounded-xl bg-slate-50 dark:bg-slate-800/50">
          {catalogLoading ? (
            <div className="p-3 text-sm text-slate-500">Loading…</div>
          ) : (
            <ul>
              {cocs.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => onSelectCocId(c.id)}
                    className={`w-full px-3 py-2.5 text-left text-sm transition-colors ${
                      selectedCocId === c.id
                        ? 'bg-indigo-50/70 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300'
                        : 'text-slate-700 hover:bg-indigo-50/50 dark:text-slate-300 dark:hover:bg-indigo-950/20'
                    }`}
                  >
                    <div className="font-medium">{c.id}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{c.data.title}</div>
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
            className="mt-3 w-full rounded-xl px-3 py-2 text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/30"
          >
            Create another COC
          </button>
        ) : null}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-lg shadow-slate-200/50 dark:bg-slate-900 dark:shadow-slate-900/30">
        {!selectedCocId ? (
          <div className="text-sm text-slate-500">Select a COC to manage quizzes.</div>
        ) : loOptions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-400 dark:border-slate-700">
            This COC has no Learning Outcomes yet. Add LO entries in Curriculum first.
            {onOpenCurriculum ? (
              <button
                onClick={onOpenCurriculum}
                className="mt-3 inline-flex rounded-xl px-3 py-2 text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/30"
              >
                Open Curriculum
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-wrap gap-2">
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm dark:bg-slate-800/50">
                  <div className="text-xs text-slate-400 dark:text-slate-500">Editing COC</div>
                  <div className="font-medium text-slate-800 dark:text-slate-100">{selectedCocId}</div>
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
                  className="rounded-xl px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  Delete quiz
                </button>
                <button
                  onClick={save}
                  disabled={saving || !selectedLoId}
                  className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
                >
                  {saving ? 'Saving…' : 'Save quiz'}
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Questions</div>
                <div className="text-xs text-slate-400 dark:text-slate-500">Target: 20 items per LO</div>
              </div>
              <button
                onClick={addQ}
                disabled={!quiz}
                className="rounded-xl px-3 py-2 text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-50 disabled:opacity-60 dark:text-indigo-400 dark:hover:bg-indigo-950/30"
              >
                Add question
              </button>
            </div>

            {quizLoading ? (
              <div className="mt-3 text-sm text-slate-500">Loading quiz…</div>
            ) : !quiz ? (
              <div className="mt-3 text-sm text-slate-500">Select a Learning Outcome.</div>
            ) : questions.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-400 dark:border-slate-700">
                No questions yet. Click “Add question”.
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {questions.map((q, idx) => (
                  <div key={idx} className="rounded-2xl bg-gradient-to-br from-white to-slate-50 p-3 shadow-md dark:from-slate-800 dark:to-slate-800/60">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-medium text-slate-800 dark:text-slate-100">Question {idx + 1}</div>
                      <button
                        onClick={() => removeQ(idx)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        Remove
                      </button>
                    </div>

                    <label className="mt-2 block text-sm">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Question text</div>
                      <textarea
                        rows={2}
                        value={q.q_text}
                        onChange={(e) => updateQ(idx, { q_text: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                      />
                    </label>

                    <div className="mt-3 grid gap-2 md:grid-cols-2">
                      {[0, 1, 2, 3].map((oi) => (
                        <label key={oi} className="text-sm">
                          <div className="text-xs text-slate-500 dark:text-slate-400">Option {oi + 1}</div>
                          <input
                            value={q.options[oi] ?? ''}
                            onChange={(e) => {
                              const opts = ensureOptionCount(q.options);
                              const currentCorrectIndex = getCorrectIndex(q);
                              opts[oi] = e.target.value;
                              const nextCorrectHash = hashAnswer(opts[currentCorrectIndex] ?? '');
                              updateQ(idx, { options: opts, correct_hash: nextCorrectHash });
                            }}
                            className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                          />
                        </label>
                      ))}
                    </div>

                    <label className="mt-3 inline-block text-sm">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Correct answer</div>
                      <select
                        value={getCorrectIndex(q)}
                        onChange={(e) => {
                          const correctIndex = clampOptionIndex(Number(e.target.value));
                          const optionText = q.options[correctIndex] ?? '';
                          updateQ(idx, { correct_hash: hashAnswer(optionText) });
                        }}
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
