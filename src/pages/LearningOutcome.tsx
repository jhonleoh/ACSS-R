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
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm text-slate-500 dark:text-slate-400">
              COC {cocNumber}: {curriculum.title}
            </div>
            <div className="mt-1 text-2xl font-semibold">{lo.title}</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{key}</div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/dashboard"
              className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              Back
            </Link>
            <Link
              to={`/quiz/${cocNumber}/${lo.lo_id}`}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:opacity-95 dark:bg-slate-100 dark:text-slate-950"
            >
              Take quiz
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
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

            <div className="prose prose-slate mt-5 max-w-none rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:prose-invert dark:border-slate-800 dark:bg-slate-950">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{lo.content_text}</ReactMarkdown>
            </div>
          </section>

          <aside className="space-y-4">
            {lo.image_url ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
                <img
                  src={lo.image_url}
                  alt="Lesson illustration"
                  className="h-auto w-full"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
              <div className="text-sm font-semibold">Assessment status</div>
              <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {progress ? (
                  <>
                    <div>
                      Result:{' '}
                      {progress.passed ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-300">Passed</span>
                      ) : (
                        <span className="font-medium text-rose-700 dark:text-rose-300">Not passed</span>
                      )}
                    </div>
                    <div className="mt-1">Score: {progress.score}/20</div>
                  </>
                ) : (
                  <>No attempt yet.</>
                )}
              </div>

              <Link
                to={`/quiz/${cocNumber}/${lo.lo_id}`}
                className="mt-4 inline-flex w-full items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:opacity-95 dark:bg-slate-100 dark:text-slate-950"
              >
                Start / Retake Quiz
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <div className="font-semibold">Reminder</div>
              <div className="mt-2">
                You can only access the next COC after passing all Learning Outcomes in the current COC.
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
