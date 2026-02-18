import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import QuizQuestionCard from '../components/QuizQuestion';
import { CheckIcon } from '../components/Icons';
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
  const answeredCount = answers.filter((a) => a !== null).length;
  const completionPercent = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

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
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-5 pb-28 sm:px-6 sm:py-6 md:pb-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="section-tag">
              COC {cocNumber}: {curriculum.title}
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">Assessment Quiz</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
              <span>{questions.length} questions</span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span>Pass ≥ {passScore} ({passPercent}%)</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/coc/${cocNumber}/lo/${loId}`}
              className="btn-soft"
            >
              ← Lesson
            </Link>
            <Link
              to="/dashboard"
              className="btn-soft"
            >
              Dashboard
            </Link>
          </div>
        </div>

        {!result ? (
          <div className="surface-card-soft mt-4 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Answered {answeredCount} of {questions.length}
              </span>
              <span className="font-semibold text-sky-700 dark:text-sky-300">{completionPercent}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 transition-all duration-300"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>
        ) : null}

        {result ? (
          <div className={`surface-card animate-slide-up mt-4 p-5 text-sm ${
            result.passed
              ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white shadow-sm dark:border-emerald-800/40 dark:from-emerald-950/30 dark:to-slate-900'
              : 'border-rose-200 bg-gradient-to-br from-rose-50 to-white shadow-sm dark:border-rose-800/40 dark:from-rose-950/30 dark:to-slate-900'
          }`}>
            <div className="flex items-center gap-2">
              {result.passed ? (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40">
                  <svg className="h-4 w-4 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                </div>
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/40">
                  <svg className="h-4 w-4 text-rose-600 dark:text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                </div>
              )}
              <div className="font-bold text-slate-800 dark:text-slate-100">
                {result.passed ? 'Congratulations!' : 'Not Passed'}
              </div>
            </div>
            <div className="mt-2 text-slate-600 dark:text-slate-300">
              Score: <span className="font-semibold">{result.score}/{questions.length}</span> —{' '}
              {result.passed ? (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Passed</span>
              ) : (
                <span className="font-semibold text-rose-600 dark:text-rose-400">Try again</span>
              )}
            </div>
            <div className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              Review mode: your answer is marked, correct answers are highlighted in green.
            </div>
            {!result.passed ? (
              <div className="mt-4">
                <Link
                  to={`/coc/${cocNumber}/lo/${loId}`}
                  className="btn-soft inline-flex w-full justify-center text-center"
                >
                  Review Learning Material
                </Link>
              </div>
            ) : null}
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
        <div className="mt-6 hidden items-center justify-between md:flex">
          <div className="text-sm text-slate-600 dark:text-slate-300">
            Pass requirement: <span className="font-medium">{passPercent}%</span> (≥ {passScore}/{questions.length}).
          </div>
          <button
            onClick={onSubmit}
            disabled={submitting || Boolean(result)}
            className="btn-primary px-6 py-3 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Saving…
              </>
            ) : result ? <><CheckIcon className="h-4 w-4" /> Submitted</> : 'Submit answers'}
          </button>
        </div>

        {/* Mobile sticky footer */}
        <div className="safe-bottom fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/60 bg-white/95 p-3 backdrop-blur-lg dark:border-slate-800/60 dark:bg-slate-950/95 md:hidden">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {answeredCount}/{questions.length} answered
            </div>
            <button
              onClick={onSubmit}
              disabled={submitting || Boolean(result)}
              className="btn-primary px-5 py-2.5 disabled:opacity-60"
            >
              {submitting ? 'Saving…' : result ? <><CheckIcon className="h-4 w-4" /> Submitted</> : 'Submit'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
