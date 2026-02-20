import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import DOMPurify from 'dompurify';
import remarkGfm from 'remark-gfm';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import { ArrowLeftIcon, ClipboardIcon, LightbulbIcon } from '../components/Icons';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getCurriculumDoc, getProgress } from '../lib/firestore';
import { getYouTubeEmbedUrl } from '../lib/media';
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
  const [criteriaChecks, setCriteriaChecks] = useState<boolean[]>([]);
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);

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
    const list = (lo?.practical_criteria ?? '')
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    setCriteriaChecks(list.map(() => false));
    setSkillsModalOpen(false);
  }, [loId, lo?.practical_criteria]);

  if (!curriculum || !lo) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <LoadingSpinner label="Loading lesson…" />
      </div>
    );
  }

  const uploadedVideoUrl = String(lo.video_url ?? '').trim();
  const youtubeUrl = getYouTubeEmbedUrl(lo.youtube_url || lo.video_id);
  const rawContent = String(lo.content_text ?? '');
  const hasHtmlContent = /<\s*[a-z][^>]*>/i.test(rawContent);
  const sanitizedHtmlContent = hasHtmlContent ? DOMPurify.sanitize(rawContent) : '';
  const criteriaList = (lo.practical_criteria ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const checkedCount = criteriaChecks.filter(Boolean).length;
  const allChecked = criteriaList.length > 0 && checkedCount === criteriaList.length;
  const requiresSkillsConfirmation = !progress && criteriaList.length > 0;

  const handleAssessmentStartAttempt = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!requiresSkillsConfirmation || allChecked) return;
    e.preventDefault();
    setSkillsModalOpen(true);
  };

  const updateCriteriaCheck = (index: number, checked: boolean) => {
    setCriteriaChecks((prev) => {
      const next = prev.length === criteriaList.length ? [...prev] : criteriaList.map(() => false);
      next[index] = checked;
      return next;
    });
  };

  const proceedToAssessment = () => {
    if (!allChecked) return;
    setSkillsModalOpen(false);
    navigate(`/quiz/${cocNumber}/${lo.lo_id}`);
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-6xl px-3 py-4 pb-20 sm:px-6 sm:py-6 lg:pb-8">
        {/* Header - compact on mobile */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="animate-fade-in">
            <div className="section-tag !px-2 !py-1 !text-[10px] sm:!px-3 sm:!py-1.5 sm:!text-xs">
              COC {cocNumber}: {curriculum.title}
            </div>
            <h1 className="mt-2 text-lg font-bold leading-tight text-slate-900 dark:text-slate-100 sm:mt-2.5 sm:text-2xl lg:text-3xl">{lo.title}</h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:mt-2 sm:text-sm">
              Review the lesson content, then start the assessment to unlock your next module.
            </p>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <Link to="/dashboard" className="btn-soft">
              <ArrowLeftIcon className="h-4 w-4" /> Back
            </Link>
            <Link
              to={`/quiz/${cocNumber}/${lo.lo_id}`}
              onClick={handleAssessmentStartAttempt}
              className="btn-primary"
            >
              <ClipboardIcon className="h-4 w-4" /> {progress ? 'Retake Assessment' : 'Start Assessment'}
            </Link>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:mt-6 lg:grid-cols-3 lg:gap-5">
          <section className="space-y-3 sm:space-y-5 lg:col-span-2">
            {/* Video card */}
            <div className="surface-card animate-fade-in-up overflow-hidden">
              <div className="aspect-video w-full bg-slate-900">
                {uploadedVideoUrl ? (
                  <video
                    controls
                    preload="metadata"
                    className="h-full w-full"
                    src={uploadedVideoUrl}
                  />
                ) : youtubeUrl ? (
                  <iframe
                    className="h-full w-full"
                    src={youtubeUrl}
                    title="YouTube video player"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-slate-300 sm:text-sm">
                    No video is available for this lesson yet.
                  </div>
                )}
              </div>
            </div>

            {/* Content card */}
            <div className="surface-card animate-fade-in-up prose-learning max-w-none p-3.5 sm:p-6" style={{ animationDelay: '100ms' }}>
              {hasHtmlContent ? (
                <div dangerouslySetInnerHTML={{ __html: sanitizedHtmlContent }} />
              ) : (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{rawContent}</ReactMarkdown>
              )}
            </div>
          </section>

          <aside className="space-y-3 sm:space-y-4 lg:sticky lg:top-24 lg:self-start">
            {/* Assessment status card - compact on mobile */}
            <div className="surface-card animate-fade-in-up p-3.5 sm:p-5" style={{ animationDelay: '100ms' }}>
              <div className="flex items-center gap-2">
                <div className={`flex h-6 w-6 items-center justify-center rounded-lg sm:h-8 sm:w-8 sm:rounded-xl ${
                  progress?.passed
                    ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400'
                    : 'bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400'
                }`}>
                  <svg className="h-3 w-3 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 sm:text-sm">Assessment Status</div>
              </div>
              <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 sm:mt-4 sm:text-sm">
                {progress ? (
                  <div className="space-y-1.5 sm:space-y-2.5">
                    <div className="flex items-center justify-between rounded-lg bg-slate-50/80 px-2.5 py-1.5 dark:bg-slate-800/50 sm:px-3 sm:py-2">
                      <span className="font-medium">Result</span>
                      {progress.passed ? (
                        <span className="badge-success">Passed</span>
                      ) : (
                        <span className="badge-danger">Not passed</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-slate-50/80 px-2.5 py-1.5 dark:bg-slate-800/50 sm:px-3 sm:py-2">
                      <span className="font-medium">Score</span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">{progress.score}/20</span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200/60 bg-slate-50/50 p-3 text-center text-[10px] text-slate-400 dark:border-slate-700/60 dark:bg-slate-800/30 dark:text-slate-500 sm:rounded-xl sm:p-4 sm:text-xs">
                    No attempt yet. Start the assessment to get started.
                  </div>
                )}
              </div>

              <Link
                to={`/quiz/${cocNumber}/${lo.lo_id}`}
                onClick={handleAssessmentStartAttempt}
                className="btn-primary mt-3 w-full !py-2 !text-xs sm:mt-5 sm:!py-2.5 sm:!text-sm"
              >
                <ClipboardIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                {progress ? 'Retake Assessment' : 'Start Assessment'}
              </Link>
            </div>

            {/* Reminder card - compact */}
            <div className="surface-card-soft animate-fade-in-up bg-gradient-to-br from-amber-50/80 to-orange-50/60 p-3 text-xs dark:from-amber-950/20 dark:to-orange-950/10 sm:p-5 sm:text-sm" style={{ animationDelay: '150ms' }}>
              <div className="flex items-center gap-2">
                <LightbulbIcon className="h-4 w-4 text-amber-500 dark:text-amber-400 sm:h-5 sm:w-5" />
                <div className="font-bold text-slate-800 dark:text-slate-100 text-xs sm:text-sm">Reminder</div>
              </div>
              <div className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 sm:mt-2.5 sm:text-sm">
                You can only access the next COC after passing all Learning Outcomes in the current COC.
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile sticky footer - compact */}
      <div className="safe-bottom fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/60 bg-white/95 p-2.5 backdrop-blur-xl dark:border-slate-800/60 dark:bg-slate-950/95 sm:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <Link to="/dashboard" className="btn-soft flex-1 !py-2 !text-xs">
            <ArrowLeftIcon className="h-3.5 w-3.5" /> Back
          </Link>
          <Link
            to={`/quiz/${cocNumber}/${lo.lo_id}`}
            onClick={handleAssessmentStartAttempt}
            className="btn-primary flex-1 !py-2 !text-xs"
          >
            <ClipboardIcon className="h-3.5 w-3.5" /> Start
          </Link>
        </div>
      </div>

      {/* Skills modal - compact on mobile */}
      {skillsModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close practical skills confirmation"
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setSkillsModalOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="practical-skills-title"
            className="surface-card animate-slide-up relative z-10 w-full max-w-xl rounded-t-2xl p-4 sm:animate-scale-in sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-start gap-2.5 sm:gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400 sm:h-10 sm:w-10 sm:rounded-xl">
                <svg className="h-4 w-4 sm:h-5 sm:w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
              <div className="flex-1">
                <h2 id="practical-skills-title" className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
                  Practical Skills Check
                </h2>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 sm:mt-1.5 sm:text-sm">
                  Confirm that you already performed the required practical tasks before starting this assessment.
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-amber-200/80 bg-amber-50/80 p-2.5 text-[11px] leading-relaxed text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100 sm:mt-4 sm:rounded-xl sm:p-3.5 sm:text-sm">
              NCII is skills-based. Reading lessons alone is not enough to pass the actual assessment. Practice the hands-on tasks first before proceeding.
            </div>

            <div className="mt-3 max-h-48 space-y-1.5 overflow-auto pr-1 sm:mt-4 sm:max-h-60 sm:space-y-2.5">
              {criteriaList.map((item, index) => (
                <label key={index} className="flex items-start gap-2 rounded-lg bg-slate-50/80 p-2 text-[11px] text-slate-700 transition-colors hover:bg-slate-100/80 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800/80 sm:gap-3 sm:p-3 sm:text-sm">
                  <input
                    type="checkbox"
                    checked={Boolean(criteriaChecks[index])}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 dark:border-slate-600 sm:h-4 sm:w-4"
                    onChange={(e) => updateCriteriaCheck(index, e.target.checked)}
                  />
                  <span className="flex-1">{item}</span>
                </label>
              ))}
            </div>

            <div className="mt-2 rounded-lg bg-slate-50/80 px-2.5 py-1.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800/50 dark:text-slate-400 sm:mt-3 sm:px-3 sm:py-2 sm:text-xs">
              Confirmed {checkedCount} of {criteriaList.length} items
            </div>

            <div className="mt-3 flex flex-col-reverse gap-2 sm:mt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setSkillsModalOpen(false)}
                className="btn-soft !py-2 !text-xs sm:!py-2.5 sm:!text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={proceedToAssessment}
                disabled={!allChecked}
                className="btn-primary !py-2 !text-xs disabled:opacity-60 sm:!py-2.5 sm:!text-sm"
              >
                Confirm and Start Assessment
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
