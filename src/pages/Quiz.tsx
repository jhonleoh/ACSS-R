import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import QuizQuestionCard from '../components/QuizQuestion';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  getCurriculumDoc,
  getAppSettings,
  getProgress,
  getQuizDoc,
  updateUserCurrentCoc,
  writeProgress,
} from '../lib/firestore';
import type { CurriculumDoc, QuizQuestion } from '../lib/types';
import { hashAnswer, loKey } from '../lib/utils';

function shuffleQuestions(questions: QuizQuestion[]) {
  const copy = questions.map((q) => ({ ...q, options: [...q.options] }));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function fallbackCorrectHash(question: QuizQuestion) {
  if (question.correct_hash) return question.correct_hash;
  if (typeof question.correct_index === 'number' && Number.isFinite(question.correct_index)) {
    const idx = Math.max(0, Math.min(question.options.length - 1, question.correct_index));
    return hashAnswer(question.options[idx] ?? '');
  }
  return '';
}

function correctIndexFromHash(question: QuizQuestion): number | null {
  const correctHash = fallbackCorrectHash(question);
  if (!correctHash) return null;
  const idx = question.options.findIndex((option) => hashAnswer(option) === correctHash);
  return idx >= 0 ? idx : null;
}

export default function QuizPage() {
  const { cocNumber: cocNumberRaw, loId } = useParams();
  const cocNumber = Number(cocNumberRaw);
  const navigate = useNavigate();

  const { user, profile, setProfileCurrentCocLocal } = useAuth();
  const { push } = useToast();

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [curriculum, setCurriculum] = useState<CurriculumDoc | null>(null);
  const [passPercent, setPassPercent] = useState<number>(75);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; passed: boolean } | null>(null);

  // --- Quiz persistence: restore answers from localStorage on mount ---
  const storageKey = useMemo(
    () => (Number.isFinite(cocNumber) && loId ? `quiz_progress_${cocNumber}_${loId}` : ''),
    [cocNumber, loId]
  );
  const initializedRef = useRef(false);

  const key = useMemo(() => {
    if (!Number.isFinite(cocNumber) || !loId) return '';
    return loKey(cocNumber, loId);
  }, [cocNumber, loId]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        if (!Number.isFinite(cocNumber) || !loId) {
          navigate('/dashboard', { replace: true });
          return;
        }

        const [quizDoc, cocDoc] = await Promise.all([getQuizDoc(cocNumber, loId), getCurriculumDoc(cocNumber)]);
        const settings = await getAppSettings();
        if (cancelled) return;

        if (!quizDoc || !Array.isArray(quizDoc.questions) || quizDoc.questions.length === 0) {
          push('Quiz not found. Add quizzes/{cocX_loY} in Firestore.', 'error');
          navigate(`/coc/${cocNumber}/lo/${loId}`, { replace: true });
          return;
        }
        if (quizDoc.questions.length !== 20) {
          push(`Note: This quiz has ${quizDoc.questions.length} items (requirement is 20).`, 'info');
        }

        const shuffledQuestions = shuffleQuestions(quizDoc.questions);

        setQuestions(shuffledQuestions);
        setCurriculum(cocDoc);
        setPassPercent(settings.passing_percent ?? 75);

        // Try restoring saved answers from localStorage
        const savedKey = `quiz_progress_${cocNumber}_${loId}`;
        let restoredAnswers: (number | null)[] | null = null;
        try {
          const raw = localStorage.getItem(savedKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length === shuffledQuestions.length) {
              restoredAnswers = parsed;
            }
          }
        } catch { /* ignore corrupt data */ }

        setAnswers(restoredAnswers ?? new Array(shuffledQuestions.length).fill(null));
        setResult(null);
        initializedRef.current = true;
      } catch {
        push('Could not load quiz.', 'error');
        navigate('/dashboard', { replace: true });
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cocNumberRaw, loId]);

  // --- Quiz persistence: save answers to localStorage on change ---
  useEffect(() => {
    if (!initializedRef.current || !storageKey || result) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(answers));
    } catch { /* storage full / unavailable */ }
  }, [answers, storageKey, result]);

  // Clear saved progress after successful submission
  const clearSavedProgress = useCallback(() => {
    if (!storageKey) return;
    try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
  }, [storageKey]);

  if (!curriculum || questions.length === 0) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <LoadingSpinner label="Loading quiz…" />
      </div>
    );
  }

  const passScore = Math.ceil((passPercent / 100) * questions.length);

  const onSubmit = async () => {
    if (!user || !profile) return;

    const unanswered = answers.filter((a) => a === null).length;
    if (unanswered > 0) {
      push(`You still have ${unanswered} unanswered question(s).`, 'info');
      return;
    }

    setSubmitting(true);
    try {
      let score = 0;
      for (let i = 0; i < questions.length; i++) {
        const selected = answers[i];
        const question = questions[i];
        if (selected === null || !question) continue;

        const selectedText = question.options[selected] ?? '';
        const userHash = hashAnswer(selectedText);
        const correctHash = fallbackCorrectHash(question);
        if (userHash === correctHash) score++;
      }
      const passed = score >= passScore;

      setResult({ score, passed });
      clearSavedProgress();

      await writeProgress(user.uid, {
        lo_id: key,
        score,
        passed,
      });

      push(
        passed ? `Passed! Score ${score}/${questions.length}.` : `Not passed. Score ${score}/${questions.length}.`,
        passed ? 'success' : 'error'
      );

      // If passed, check if ALL LOs in this COC are passed to unlock next COC.
      if (passed) {
        const loIds = curriculum.learning_outcomes.map((x) => x.lo_id);
        let allPassed = true;
        for (const id of loIds) {
          const p = await getProgress(user.uid, cocNumber, id);
          if (!p?.passed) {
            allPassed = false;
            break;
          }
        }

        if (allPassed) {
          const nextCoc = cocNumber + 1;
          if (nextCoc > profile.current_coc) {
            await updateUserCurrentCoc(user.uid, nextCoc);
            setProfileCurrentCocLocal(nextCoc);
            push(`COC ${nextCoc} unlocked!`, 'success');
          }
        }
      }
    } catch (err: any) {
      push(err?.message ?? 'Could not save quiz result.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-6 pb-28 md:pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
              COC {cocNumber}: {curriculum.title}
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-800 dark:text-slate-100">Assessment Quiz</div>
            <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              {key} • {questions.length} items • Pass ≥ {passScore} ({passPercent}%)
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/coc/${cocNumber}/lo/${loId}`}
              className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              Back to lesson
            </Link>
            <Link
              to="/dashboard"
              className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              Dashboard
            </Link>
          </div>
        </div>

        {result ? (
          <div className={`mt-4 rounded-2xl p-5 text-sm shadow-xl ${
            result.passed
              ? 'bg-gradient-to-br from-emerald-50 to-white shadow-emerald-200/40 dark:from-emerald-950/30 dark:to-slate-900 dark:shadow-emerald-900/20'
              : 'bg-gradient-to-br from-rose-50 to-white shadow-rose-200/40 dark:from-rose-950/30 dark:to-slate-900 dark:shadow-rose-900/20'
          }`}>
            <div className="font-bold text-slate-800 dark:text-slate-100">Result</div>
            <div className="mt-1 text-slate-600 dark:text-slate-300">
              Score: <span className="font-semibold">{result.score}/{questions.length}</span> —{' '}
              {result.passed ? (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Passed</span>
              ) : (
                <span className="font-semibold text-rose-600 dark:text-rose-400">Not passed</span>
              )}
            </div>
            <div className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              Review mode is enabled below: your answer is marked, and correct answers are highlighted.
            </div>
          </div>
        ) : null}

        <div className="mt-6 grid gap-4">
          {questions.map((q, idx) => (
            <QuizQuestionCard
              key={idx}
              index={idx}
              question={q}
              value={answers[idx]}
              onChange={(i) =>
                setAnswers((prev) => {
                  const next = [...prev];
                  next[idx] = i;
                  return next;
                })
              }
              disabled={submitting || Boolean(result)}
              feedback={
                result
                  ? {
                      correctIndex: correctIndexFromHash(q),
                      userIndex: answers[idx],
                    }
                  : undefined
              }
            />
          ))}
        </div>

        {/* Desktop inline footer */}
        <div className="mt-6 hidden flex-col gap-3 sm:flex-row sm:items-center sm:justify-between md:flex">
          <div className="text-sm text-slate-600 dark:text-slate-300">
            Pass requirement: <span className="font-medium">{passPercent}%</span> (≥ {passScore}/{questions.length}).
          </div>
          <button
            onClick={onSubmit}
            disabled={submitting || Boolean(result)}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
          >
            {submitting ? 'Saving…' : result ? 'Submitted' : 'Submit answers'}
          </button>
        </div>

        {/* Mobile sticky footer */}
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/90 p-4 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-md dark:bg-slate-950/90 dark:shadow-[0_-4px_20px_rgba(0,0,0,0.3)] md:hidden">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Pass ≥ {passScore}/{questions.length} ({passPercent}%)
            </div>
            <button
              onClick={onSubmit}
              disabled={submitting || Boolean(result)}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
            >
              {submitting ? 'Saving…' : result ? 'Submitted' : 'Submit answers'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
