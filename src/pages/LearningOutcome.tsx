import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import { ArrowLeftIcon, ClipboardIcon, LightbulbIcon } from '../components/Icons';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getCurriculumDoc, getProgress } from '../lib/firestore';
import type { CurriculumDoc, LearningOutcome, ProgressDoc } from '../lib/types';

export default function LearningOutcomePage() {
  const { cocNumber: cocNumberRaw, loId } = useParams();
  const cocNumber = Number(cocNumberRaw);
  const navigate = useNavigate();

  const { user } = useAuth();
  const { push } = useToast();

  const [curriculum, setCurriculum] = useState<CurriculumDoc | null>(null);
  const [lo, setLo] = useState<LearningOutcome | null>(null);
  const [progress, setProgress] = useState<ProgressDoc | null>(null);
  const [checkedCount, setCheckedCount] = useState(0);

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

  useEffect(() => {
    setCheckedCount(0);
  }, [loId]);

  if (!curriculum || !lo) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <LoadingSpinner label="Loading lesson…" />
      </div>
    );
  }

  const youtubeUrl = `https://www.youtube-nocookie.com/embed/${lo.video_id}`;
  const criteriaList = (lo.practical_criteria ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const allChecked = criteriaList.length > 0 && checkedCount === criteriaList.length;
  const shouldBlockQuizStart = !progress && criteriaList.length > 0 && !allChecked;

  const handleQuizStartAttempt = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!shouldBlockQuizStart) return;
    e.preventDefault();
    alert('Please confirm all practical skills first.');
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-5 pb-24 sm:px-6 sm:py-6 lg:pb-8">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="section-tag">
              COC {cocNumber}: {curriculum.title}
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">{lo.title}</h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Review the lesson content, then take the quiz to unlock your next module.
            </p>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <Link
              to="/dashboard"
              className="btn-soft"
            >
              <ArrowLeftIcon className="h-4 w-4" /> Back
            </Link>
            <Link
              to={`/quiz/${cocNumber}/${lo.lo_id}`}
              onClick={handleQuizStartAttempt}
              className={`btn-primary ${shouldBlockQuizStart ? 'cursor-not-allowed opacity-50' : ''}`}
            >
              <ClipboardIcon className="h-4 w-4" /> Take quiz
            </Link>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3 sm:mt-6">
          <section className="space-y-5 lg:col-span-2">
            <div className="surface-card overflow-hidden">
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

            <div className="surface-card prose-learning max-w-none p-5 sm:p-6">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{lo.content_text}</ReactMarkdown>
            </div>
          </section>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            {lo.image_url ? (
              <div className="surface-card overflow-hidden">
                <img
                  src={lo.image_url}
                  alt="Lesson illustration"
                  className="h-auto w-full"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : null}

            <div className="surface-card p-5">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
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

              {!progress && criteriaList.length > 0 ? (
                <div className="mb-4 mt-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                  <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Practical Skills Check
                  </div>
                  <div className="space-y-2">
                    {criteriaList.map((item, index) => (
                      <label key={index} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          className="mt-1 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                          onChange={(e) => {
                            if (e.target.checked) setCheckedCount((c) => c + 1);
                            else setCheckedCount((c) => c - 1);
                          }}
                        />
                        <span>{item}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}

              <Link
                to={`/quiz/${cocNumber}/${lo.lo_id}`}
                onClick={handleQuizStartAttempt}
                className={`btn-primary mt-4 w-full ${shouldBlockQuizStart ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                {progress ? 'Retake Quiz' : 'Start Quiz'}
              </Link>
            </div>

            <div className="surface-card-soft bg-gradient-to-br from-white/80 to-slate-100/80 p-5 text-sm dark:from-slate-900/70 dark:to-slate-800/50">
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

      <div className="safe-bottom fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/70 bg-white/95 p-3 backdrop-blur-xl dark:border-slate-800/70 dark:bg-slate-950/92 sm:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <Link to="/dashboard" className="btn-soft flex-1">
            <ArrowLeftIcon className="h-4 w-4" /> Back
          </Link>
          <Link
            to={`/quiz/${cocNumber}/${lo.lo_id}`}
            onClick={handleQuizStartAttempt}
            className={`btn-primary flex-1 ${shouldBlockQuizStart ? 'cursor-not-allowed opacity-50' : ''}`}
          >
            <ClipboardIcon className="h-4 w-4" /> Quiz
          </Link>
        </div>
      </div>
    </div>
  );
}
