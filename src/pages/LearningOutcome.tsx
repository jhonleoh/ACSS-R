import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../contexts/AuthContext';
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
      <main className="mx-auto max-w-5xl px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
              COC {cocNumber}: {curriculum.title}
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-800 dark:text-slate-100">{lo.title}</div>
            <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">{key}</div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/dashboard"
              className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              Back
            </Link>
            <Link
              to={`/quiz/${cocNumber}/${lo.lo_id}`}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-indigo-500/25 transition-all hover:bg-indigo-700 hover:shadow-lg dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              Take quiz
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <div className="overflow-hidden rounded-2xl bg-white shadow-xl shadow-slate-200/60 dark:bg-slate-900 dark:shadow-slate-900/40">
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

            <div className="prose-learning mt-5 max-w-none rounded-2xl bg-white p-6 shadow-xl shadow-slate-200/60 dark:bg-slate-900 dark:shadow-slate-900/40">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{lo.content_text}</ReactMarkdown>
            </div>
          </section>

          <aside className="space-y-4">
            {lo.image_url ? (
              <div className="overflow-hidden rounded-2xl bg-white shadow-lg shadow-slate-200/50 dark:bg-slate-900 dark:shadow-slate-900/30">
                <img
                  src={lo.image_url}
                  alt="Lesson illustration"
                  className="h-auto w-full"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : null}

            <div className="rounded-2xl bg-white p-5 shadow-xl shadow-slate-200/60 dark:bg-slate-900 dark:shadow-slate-900/40">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Assessment status</div>
              <div className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                {progress ? (
                  <>
                    <div>
                      Result:{' '}
                      {progress.passed ? (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">Passed</span>
                      ) : (
                        <span className="font-semibold text-rose-600 dark:text-rose-400">Not passed</span>
                      )}
                    </div>
                    <div className="mt-1">Score: <span className="font-medium text-slate-700 dark:text-slate-200">{progress.score}/20</span></div>
                  </>
                ) : (
                  <>No attempt yet.</>
                )}
              </div>

              <Link
                to={`/quiz/${cocNumber}/${lo.lo_id}`}
                className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
              >
                Start / Retake Quiz
              </Link>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-white to-slate-50 p-5 text-sm shadow-md dark:from-slate-900 dark:to-slate-800">
              <div className="font-semibold text-slate-800 dark:text-slate-100">Reminder</div>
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
