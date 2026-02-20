import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CurriculumDoc, QuizDoc, QuizQuestion } from '../lib/types';
import { adminDeleteQuizDoc, adminUpsertQuizDoc, getAllCurriculumDocs, getQuizDoc } from '../lib/firestore';
import { hashAnswer } from '../lib/utils';
import { friendlyErrorMessage, logFriendlyError } from '../lib/firebaseAuthErrors';
import clsx from 'clsx';

type ToastFn = (msg: string, type?: 'success' | 'error' | 'info') => void;
type Props = {
  push: ToastFn;
  selectedCocId: string;
  onSelectCocId: (id: string) => void;
  onOpenCurriculum?: () => void;
};

type CurriculumListItem = { id: string; data: CurriculumDoc };
type EditorMode = 'visual' | 'text';

/* ── helpers ── */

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

/* ── Simple text format conversion ── */

const LETTER = ['A', 'B', 'C', 'D'] as const;

/** Convert quiz questions to a simple readable text format. */
function quizToText(questions: QuizQuestion[]): string {
  if (questions.length === 0) return '';
  return questions
    .map((q, i) => {
      const correctIdx = getCorrectIndex(q);
      const lines = [`Q${i + 1}: ${q.q_text}`];
      q.options.forEach((opt, oi) => {
        lines.push(`${LETTER[oi]}) ${opt}`);
      });
      lines.push(`Answer: ${LETTER[correctIdx]}`);
      return lines.join('\n');
    })
    .join('\n\n');
}

/** Parse the simple text format back into QuizQuestion[]. */
function textToQuiz(text: string): QuizQuestion[] | string {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Split into question blocks by blank lines
  const blocks = trimmed.split(/\n\s*\n/).filter((b) => b.trim());
  if (blocks.length === 0) return 'No questions found. Check the format.';

  const questions: QuizQuestion[] = [];

  for (let bi = 0; bi < blocks.length; bi++) {
    const lines = blocks[bi]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    // Extract question text: starts with "Q:" or "Q1:" etc.
    const qLine = lines.find((l) => /^Q\d*[:.]\s*/i.test(l));
    if (!qLine) return `Block ${bi + 1}: Missing question line (should start with "Q:" or "Q1:").`;
    const qText = qLine.replace(/^Q\d*[:.]\s*/i, '').trim();

    // Extract options: A) ... B) ... C) ... D) ...
    const opts: string[] = [];
    for (const letter of LETTER) {
      const optLine = lines.find((l) => new RegExp(`^${letter}[).]\\s*`, 'i').test(l));
      if (optLine) {
        opts.push(optLine.replace(new RegExp(`^${letter}[).]\\s*`, 'i'), '').trim());
      }
    }
    if (opts.length < 2) return `Block ${bi + 1}: Need at least options A and B.`;
    while (opts.length < 4) opts.push('');

    // Extract correct answer: "Answer: A" or "Ans: B" etc.
    const ansLine = lines.find((l) => /^(answer|ans)[:.]\s*/i.test(l));
    let correctIdx = 0;
    if (ansLine) {
      const ansLetter = ansLine.replace(/^(answer|ans)[:.]\s*/i, '').trim().toUpperCase();
      const idx = LETTER.indexOf(ansLetter as (typeof LETTER)[number]);
      if (idx >= 0) correctIdx = idx;
    }

    const normalized = normalizeQuestion({
      q_text: qText,
      options: opts,
      correct_hash: hashAnswer(opts[clampOptionIndex(correctIdx)] ?? ''),
    });
    questions.push(normalized);
  }

  return questions;
}

const TEXT_SAMPLE = `Q1: What is the main component of a CPU?
A) Arithmetic Logic Unit
B) Hard Drive
C) RAM
D) Power Supply
Answer: A

Q2: Which port is used for internet connection?
A) VGA
B) HDMI
C) RJ-45
D) USB
Answer: C`;

/* ── Component ── */

export default function AdminQuizEditor({ push, selectedCocId, onSelectCocId, onOpenCurriculum }: Props) {
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [cocs, setCocs] = useState<CurriculumListItem[]>([]);
  const [selectedLoId, setSelectedLoId] = useState<string>('');
  const [quiz, setQuiz] = useState<QuizDoc | null>(null);

  const [editorMode, setEditorMode] = useState<EditorMode>('text');
  const [textContent, setTextContent] = useState('');
  const [textError, setTextError] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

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
      logFriendlyError('Admin quiz load curriculum', e);
      push(friendlyErrorMessage(e, 'Could not load curriculum.'), 'error');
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
      setTextContent(quizToText(normalized.questions));
      setTextError(null);
      if (!data) {
        push('No quiz yet for this LO. Add questions then save.', 'info');
      }
    } catch (e: unknown) {
      logFriendlyError('Admin quiz load', e);
      push(friendlyErrorMessage(e, 'Could not load quiz.'), 'error');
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
      setTextContent('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCocId, selectedLoId, loOptions]);

  const save = async () => {
    if (!selectedLoId) return;

    // If in text mode, parse and apply text first
    if (editorMode === 'text') {
      const result = textToQuiz(textContent);
      if (typeof result === 'string') {
        setTextError(result);
        push(result, 'error');
        return;
      }
      setQuiz({ questions: result });
      setTextError(null);

      setSaving(true);
      try {
        const sanitized: QuizDoc = {
          questions: result.map((q) => ({
            q_text: q.q_text,
            options: ensureOptionCount(q.options),
            correct_hash: q.correct_hash,
          })),
        };
        await adminUpsertQuizDoc(selectedCocNumber, selectedLoId, sanitized);
        push('Quiz saved.', 'success');
      } catch (e: unknown) {
        logFriendlyError('Admin quiz save', e);
        push(friendlyErrorMessage(e, 'Could not save quiz.'), 'error');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!quiz) return;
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
      logFriendlyError('Admin quiz save', e);
      push(friendlyErrorMessage(e, 'Could not save quiz.'), 'error');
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
      setTextContent('');
      setTextError(null);
      push('Quiz deleted.', 'success');
    } catch (e: unknown) {
      logFriendlyError('Admin quiz delete', e);
      push(friendlyErrorMessage(e, 'Could not delete quiz.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const questions = useMemo(() => (quiz ? quiz.questions : []), [quiz]);

  const updateQ = (idx: number, patch: Partial<QuizQuestion>) => {
    setQuiz((prev) => {
      if (!prev) return prev;
      const qs = [...prev.questions];
      const current =
        qs[idx] ?? normalizeQuestion({ q_text: '', options: ['', '', '', ''], correct_hash: hashAnswer('') });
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

  // Sync quiz state when switching modes
  const switchMode = useCallback(
    (mode: EditorMode) => {
      if (mode === 'text' && quiz) {
        setTextContent(quizToText(quiz.questions));
        setTextError(null);
      } else if (mode === 'visual' && quiz) {
        const result = textToQuiz(textContent);
        if (typeof result === 'string') {
          push(result, 'error');
          return;
        }
        setQuiz({ questions: result });
        setTextError(null);
      }
      setEditorMode(mode);
    },
    [quiz, textContent, push],
  );

  const applyTextToQuiz = useCallback(() => {
    const result = textToQuiz(textContent);
    if (typeof result === 'string') {
      setTextError(result);
      return false;
    }
    setQuiz({ questions: result });
    setTextError(null);
    return true;
  }, [textContent]);

  const insertSample = () => {
    setTextContent(TEXT_SAMPLE);
    setTextError(null);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      {/* ── COC sidebar ── */}
      <div className="surface-card p-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Competencies (COC)</div>
          <button
            onClick={refreshCurriculum}
            disabled={catalogLoading}
            className="btn-soft px-2 py-1 text-xs disabled:opacity-60"
          >
            Refresh
          </button>
        </div>

        <div className="mt-3 max-h-[420px] overflow-auto rounded-xl bg-slate-50 dark:bg-slate-800/50">
          {catalogLoading ? (
            <div className="p-3 text-sm text-slate-500">Loading&hellip;</div>
          ) : (
            <ul>
              {cocs.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => onSelectCocId(c.id)}
                    className={`w-full px-3 py-2.5 text-left text-sm transition-colors ${
                      selectedCocId === c.id
                        ? 'bg-sky-50/70 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300'
                        : 'text-slate-700 hover:bg-sky-50/50 dark:text-slate-300 dark:hover:bg-sky-950/20'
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
            className="mt-3 w-full rounded-xl px-3 py-2 text-sm font-medium text-sky-600 transition-colors hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/30"
          >
            Create another COC
          </button>
        ) : null}
      </div>

      {/* ── Main editor panel (no backdrop-blur) ── */}
      <div className="rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-700/50 dark:bg-slate-900">
        {!selectedCocId ? (
          <div className="text-sm text-slate-500">Select a COC to manage quizzes.</div>
        ) : loOptions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-400 dark:border-slate-700">
            This COC has no Learning Outcomes yet. Add LO entries in Curriculum first.
            {onOpenCurriculum ? (
              <button
                onClick={onOpenCurriculum}
                className="mt-3 inline-flex rounded-xl px-3 py-2 text-sm font-medium text-sky-600 transition-colors hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/30"
              >
                Open Curriculum
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {/* Header row */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-wrap gap-2">
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm dark:bg-slate-800/50">
                  <div className="text-xs text-slate-400 dark:text-slate-500">Editing COC</div>
                  <div className="font-medium text-slate-800 dark:text-slate-100">{selectedCocId}</div>
                </div>
                <label className="text-sm">
                  <div className="field-label">Learning Outcome</div>
                  <select
                    value={selectedLoId}
                    onChange={(e) => setSelectedLoId(e.target.value)}
                    className="input-field w-64"
                  >
                    {loOptions.map((lo) => (
                      <option key={lo.lo_id} value={lo.lo_id}>
                        {lo.lo_id} &mdash; {lo.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={del}
                  disabled={saving || !selectedLoId}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 active:bg-rose-100 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  Delete quiz
                </button>
                <button
                  onClick={save}
                  disabled={saving || !selectedLoId}
                  className="btn-primary px-3 py-2 disabled:opacity-60"
                >
                  {saving ? 'Saving\u2026' : 'Save quiz'}
                </button>
              </div>
            </div>

            {/* Editor mode toggle */}
            <div className="mt-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Questions {quiz ? `(${questions.length})` : ''}
                </div>
                <div className="text-xs text-slate-400 dark:text-slate-500">Target: 20 items per LO</div>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  onClick={() => switchMode('text')}
                  className={clsx(
                    'rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                    editorMode === 'text'
                      ? 'bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
                  )}
                >
                  Text
                </button>
                <button
                  onClick={() => switchMode('visual')}
                  className={clsx(
                    'rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                    editorMode === 'visual'
                      ? 'bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
                  )}
                >
                  Visual
                </button>
              </div>
            </div>

            {quizLoading ? (
              <div className="mt-3 text-sm text-slate-500">Loading quiz&hellip;</div>
            ) : !quiz ? (
              <div className="mt-3 text-sm text-slate-500">Select a Learning Outcome.</div>
            ) : editorMode === 'text' ? (
              /* ===== TEXT EDITOR ===== */
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={insertSample}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-sky-600 transition-colors hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/30"
                  >
                    Insert sample
                  </button>
                  <button
                    onClick={() => {
                      if (applyTextToQuiz()) push('Validated successfully!', 'success');
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                  >
                    Validate
                  </button>
                </div>

                {textError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-400">
                    {textError}
                  </div>
                )}

                <textarea
                  ref={textRef}
                  value={textContent}
                  onChange={(e) => {
                    setTextContent(e.target.value);
                    setTextError(null);
                  }}
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:focus:border-sky-500 dark:focus:ring-sky-500"
                  rows={Math.max(12, Math.min(40, textContent.split('\n').length + 3))}
                  placeholder={`Type your quiz here. Example:\n\n${TEXT_SAMPLE}`}
                />

                <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  <strong>Format:</strong> Each question block separated by a blank line.
                  <div className="mt-1 space-y-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                    <div>Q1: Your question here</div>
                    <div>A) First option</div>
                    <div>B) Second option</div>
                    <div>C) Third option</div>
                    <div>D) Fourth option</div>
                    <div>Answer: A</div>
                  </div>
                </div>
              </div>
            ) : (
              /* ===== VISUAL EDITOR ===== */
              <div className="mt-3 space-y-3">
                <div className="flex justify-end">
                  <button
                    onClick={addQ}
                    disabled={!quiz}
                    className="rounded-xl px-3 py-2 text-sm font-medium text-sky-600 transition-colors hover:bg-sky-50 disabled:opacity-60 dark:text-sky-400 dark:hover:bg-sky-950/30"
                  >
                    + Add question
                  </button>
                </div>

                {questions.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400 dark:border-slate-700">
                    No questions yet. Click &ldquo;+ Add question&rdquo; above or switch to Text mode.
                  </div>
                )}

                {questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        Question {idx + 1}
                      </div>
                      <button
                        onClick={() => removeQ(idx)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        Remove
                      </button>
                    </div>

                    <label className="mt-2 block text-sm">
                      <div className="field-label">Question text</div>
                      <textarea
                        rows={2}
                        value={q.q_text}
                        onChange={(e) => updateQ(idx, { q_text: e.target.value })}
                        className="input-field"
                      />
                    </label>

                    <div className="mt-3 grid gap-2 md:grid-cols-2">
                      {[0, 1, 2, 3].map((oi) => (
                        <label key={oi} className="text-sm">
                          <div className="field-label">Option {oi + 1}</div>
                          <input
                            value={q.options[oi] ?? ''}
                            onChange={(e) => {
                              const opts = ensureOptionCount(q.options);
                              const currentCorrectIndex = getCorrectIndex(q);
                              opts[oi] = e.target.value;
                              const nextCorrectHash = hashAnswer(opts[currentCorrectIndex] ?? '');
                              updateQ(idx, { options: opts, correct_hash: nextCorrectHash });
                            }}
                            className="input-field"
                          />
                        </label>
                      ))}
                    </div>

                    <label className="mt-3 inline-block text-sm">
                      <div className="field-label">Correct answer</div>
                      <select
                        value={getCorrectIndex(q)}
                        onChange={(e) => {
                          const correctIndex = clampOptionIndex(Number(e.target.value));
                          const optionText = q.options[correctIndex] ?? '';
                          updateQ(idx, { correct_hash: hashAnswer(optionText) });
                        }}
                        className="input-field"
                      >
                        <option value={0}>Option 1</option>
                        <option value={1}>Option 2</option>
                        <option value={2}>Option 3</option>
                        <option value={3}>Option 4</option>
                      </select>
                    </label>
                  </div>
                ))}

                <button
                  onClick={addQ}
                  className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-sm font-medium text-sky-600 transition-colors hover:border-sky-400 hover:bg-sky-50 dark:border-slate-600 dark:text-sky-400 dark:hover:border-sky-500 dark:hover:bg-sky-950/30"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  Add question
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
