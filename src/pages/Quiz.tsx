import React, { useEffect, useMemo, useState } from 'react';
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
        setAnswers(new Array(shuffledQuestions.length).fill(null));
        setResult(null);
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
      <main className="mx-auto max-w-5xl px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm text-slate-500 dark:text-slate-400">
              COC {cocNumber}: {curriculum.title}
            </div>
            <div className="mt-1 text-2xl font-semibold">Assessment Quiz</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {key} • {questions.length} items • Pass ≥ {passScore} ({passPercent}%)
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/coc/${cocNumber}/lo/${loId}`}
              className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              Back to lesson
            </Link>
            <Link
              to="/dashboard"
              className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              Dashboard
            </Link>
          </div>
        </div>

        {result ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <div className="font-semibold">Result</div>
            <div className="mt-1">
              Score: <span className="font-medium">{result.score}/{questions.length}</span> —{' '}
              {result.passed ? (
                <span className="font-medium text-emerald-700 dark:text-emerald-300">Passed</span>
              ) : (
                <span className="font-medium text-rose-700 dark:text-rose-300">Not passed</span>
              )}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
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

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-slate-600 dark:text-slate-300">
            Pass requirement: <span className="font-medium">{passPercent}%</span> (≥ {passScore}/{questions.length}).
          </div>
          <button
            onClick={onSubmit}
            disabled={submitting || Boolean(result)}
            className="inline-flex items-center justify-center rounded-md bg-slate-900 px-5 py-3 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950"
          >
            {submitting ? 'Saving…' : result ? 'Submitted' : 'Submit answers'}
          </button>
        </div>
      </main>
    </div>
  );
}
