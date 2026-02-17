import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import { ArrowLeftIcon, ClipboardIcon, LightbulbIcon } from '../components/Icons';
import { useToast } from '../contexts/ToastContext';
import { getCurriculumDoc, getProgress } from '../lib/firestore';
import type { CurriculumDoc, LearningOutcome, ProgressDoc } from '../lib/types';
import { loKey } from '../lib/utils';

export default function LearningOutcomePage() {
  const { cocNumber: cocNumberRaw, loId } = useParams();
  const cocNumber = Number(cocNumberRaw);
  const navigate = useNavigate();

  const { user } = useAuth();
  const { push } = useToast();

  const [curriculum, setCurriculum] = useState<CurriculumDoc | null>(null);
  const [lo, setLo] = useState<LearningOutcome | null>(null);
  const [progress, setProgress] = useState<ProgressDoc | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!Number.isFinite(cocNumber) || !loId) {
          navigate('/dashboard', { replace: true });
          return;
        }
        const doc = await getCurriculumDoc(cocNumber);
        if (cancelled) return;
        if (!doc) {
          push('Lesson not found. Check curriculum data in Firestore.', 'error');
          navigate('/dashboard', { replace: true });
          return;
        }
        setCurriculum(doc);
        const found = doc.learning_outcomes.find((x) => x.lo_id === loId) ?? null;
        setLo(found);
        if (!found) {
          push('Learning Outcome not found in this COC.', 'error');
          navigate('/dashboard', { replace: true });
          return;
        }
      } catch {
        push('Could not load lesson.', 'error');
        navigate('/dashboard', { replace: true });
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cocNumberRaw, loId]);

  useEffect(() => {
    let cancelled = false;
    if (!user || !Number.isFinite(cocNumber) || !loId) return;

    (async () => {
      try {
        const p = await getProgress(user.uid, cocNumber, loId);
        if (cancelled) return;
        setProgress(p);
      } catch {
        // ignore
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, cocNumber, loId]);

  const key = useMemo(() => {
    if (!Number.isFinite(cocNumber) || !loId) return '';
    return loKey(cocNumber, loId);
  }, [cocNumber, loId]);

  if (!curriculum || !lo) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <LoadingSpinner label="Loading lesson…" />
      </div>
    );
  }

  const youtubeUrl = `https://www.youtube-nocookie.com/embed/${lo.video_id}`;

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
              COC {cocNumber}: {curriculum.title}
            </div>
            <h1 className="mt-2 text-xl font-bold text-slate-800 dark:text-slate-100 sm:text-2xl">{lo.title}</h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 active:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              <ArrowLeftIcon className="h-4 w-4" /> Back
            </Link>
            <Link
              to={`/quiz/${cocNumber}/${lo.lo_id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-indigo-700 active:bg-indigo-800 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              <ClipboardIcon className="h-4 w-4" /> Take quiz
            </Link>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3 sm:mt-6">
          <section className="lg:col-span-2 space-y-5">
            <div className="overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-sm dark:border-slate-800/60 dark:bg-slate-900">
              <div className="aspect-video w-full bg-black">
                <iframe
                  className="h-full w-full"
                  src={youtubeUrl}
                  title="YouTube video player"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            </div>

            <div className="prose-learning max-w-none rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm dark:border-slate-800/60 dark:bg-slate-900 sm:p-6">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{lo.content_text}</ReactMarkdown>
            </div>
          </section>

          <aside className="space-y-4">
            {lo.image_url ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-sm dark:border-slate-800/60 dark:bg-slate-900">
                <img
                  src={lo.image_url}
                  alt="Lesson illustration"
                  className="h-auto w-full"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm dark:border-slate-800/60 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Assessment Status</div>
              </div>
              <div className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                {progress ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span>Result</span>
                      {progress.passed ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">Passed</span>
                      ) : (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">Not passed</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Score</span>
                      <span className="font-medium text-slate-700 dark:text-slate-200">{progress.score}/20</span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-400 dark:bg-slate-800/50 dark:text-slate-500">
                    No attempt yet. Take the quiz to get started.
                  </div>
                )}
              </div>

              <Link
                to={`/quiz/${cocNumber}/${lo.lo_id}`}
                className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-indigo-700 active:bg-indigo-800 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              >
                {progress ? 'Retake Quiz' : 'Start Quiz'}
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200/60 bg-gradient-to-br from-white to-slate-50 p-5 text-sm dark:border-slate-800/60 dark:from-slate-900 dark:to-slate-800">
              <div className="flex items-center gap-2">
                <LightbulbIcon className="h-5 w-5 text-amber-500" />
                <div className="font-semibold text-slate-800 dark:text-slate-100">Reminder</div>
              </div>
              <div className="mt-2 leading-relaxed text-slate-500 dark:text-slate-400">
                You can only access the next COC after passing all Learning Outcomes in the current COC.
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
