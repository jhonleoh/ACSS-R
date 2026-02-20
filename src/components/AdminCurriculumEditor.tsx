import { useEffect, useMemo, useRef, useState } from 'react';
import RichTextEditor from './RichTextEditor';
import ConfirmModal from './ConfirmModal';
import { deleteImageKitFile, uploadFileToImageKit } from '../lib/imagekit';
import { collectLearningOutcomeAssetIds, filterContentImageAssets, getYouTubeEmbedUrl } from '../lib/media';
import type { CurriculumDoc, LearningOutcome } from '../lib/types';
import { adminDeleteCurriculumDoc, adminUpsertCurriculumDoc, getAllCurriculumDocs, getCurriculumDoc } from '../lib/firestore';
import { friendlyErrorMessage, logFriendlyError } from '../lib/firebaseAuthErrors';
import { useUnsavedChangesWarning } from '../lib/useUnsavedChangesWarning';

type ToastFn = (msg: string, type?: 'success' | 'error' | 'info') => void;
type Props = {
  push: ToastFn;
  selectedCocId: string;
  onSelectCocId: (id: string) => void;
};

type CurriculumListItem = { id: string; data: CurriculumDoc };

function cocNumberFromId(id: string) {
  const n = Number(String(id).replace('coc_', ''));
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function sanitizeText(value: unknown) {
  return String(value ?? '').trim();
}

function normalizeVideoSource(value: unknown, hasUploadedVideo: boolean): 'youtube' | 'upload' {
  const raw = sanitizeText(value).toLowerCase();
  if (raw === 'upload' || raw === 'youtube') return raw;
  return hasUploadedVideo ? 'upload' : 'youtube';
}

function emptyLearningOutcome(index: number): LearningOutcome {
  return {
    lo_id: `lo${index + 1}`,
    title: 'New LO',
    video_source: 'youtube',
    youtube_url: '',
    video_url: '',
    video_file_id: '',
    content_text: '',
    content_images: [],
    practical_criteria: '',
  };
}

function normalizeLearningOutcome(raw: Partial<LearningOutcome> | undefined, index: number): LearningOutcome {
  const fallback = emptyLearningOutcome(index);
  const legacyVideoId = sanitizeText(raw?.video_id);
  const youtubeUrl = sanitizeText(raw?.youtube_url) || (legacyVideoId ? `https://youtu.be/${legacyVideoId}` : '');
  const videoUrl = sanitizeText(raw?.video_url);
  const videoSource = normalizeVideoSource(raw?.video_source, Boolean(videoUrl));
  const contentImages = Array.isArray(raw?.content_images)
    ? raw.content_images
        .map((asset) => ({
          file_id: sanitizeText(asset?.file_id),
          url: sanitizeText(asset?.url),
        }))
        .filter((asset) => asset.file_id && asset.url)
    : [];

  return {
    lo_id: sanitizeText(raw?.lo_id) || fallback.lo_id,
    title: sanitizeText(raw?.title) || fallback.title,
    video_source: videoSource,
    youtube_url: youtubeUrl,
    video_url: videoUrl,
    video_file_id: sanitizeText(raw?.video_file_id),
    content_text: String(raw?.content_text ?? ''),
    content_images: contentImages,
    practical_criteria: String(raw?.practical_criteria ?? ''),
  };
}

function emptyCoc(title = 'New Competency'): CurriculumDoc {
  return {
    title,
    learning_outcomes: [],
  };
}

function normalizeCoc(data: CurriculumDoc): CurriculumDoc {
  return {
    title: String(data?.title ?? ''),
    learning_outcomes: Array.isArray(data?.learning_outcomes)
      ? data.learning_outcomes.map((lo, idx) => normalizeLearningOutcome(lo, idx))
      : [],
  };
}

function cloneCoc(data: CurriculumDoc): CurriculumDoc {
  return normalizeCoc(data);
}

function sanitizeLearningOutcome(lo: LearningOutcome, index: number): LearningOutcome {
  const loId = sanitizeText(lo.lo_id) || `lo${index + 1}`;
  const title = sanitizeText(lo.title) || `Learning Outcome ${index + 1}`;
  const videoSource = normalizeVideoSource(lo.video_source, Boolean(sanitizeText(lo.video_url)));
  const youtubeUrl = sanitizeText(lo.youtube_url);
  const videoUrl = sanitizeText(lo.video_url);
  const videoFileId = sanitizeText(lo.video_file_id);
  const contentText = String(lo.content_text ?? '');
  const practicalCriteria = String(lo.practical_criteria ?? '').trim();
  const contentImages = filterContentImageAssets(contentText, lo.content_images);

  const next: LearningOutcome = {
    lo_id: loId,
    title,
    video_source: videoSource,
    content_text: contentText,
  };

  if (practicalCriteria) next.practical_criteria = practicalCriteria;
  if (videoUrl) {
    next.video_url = videoUrl;
    if (videoFileId) next.video_file_id = videoFileId;
  } else if (youtubeUrl) {
    next.youtube_url = youtubeUrl;
  }
  if (contentImages.length > 0) {
    next.content_images = contentImages;
  }

  return next;
}

function sanitizeCoc(data: CurriculumDoc): CurriculumDoc {
  return {
    title: String(data?.title ?? '').trim(),
    learning_outcomes: (data?.learning_outcomes ?? []).map((lo, idx) => sanitizeLearningOutcome(lo, idx)),
  };
}

function collectCocAssetIds(data: CurriculumDoc | null): Set<string> {
  const ids = new Set<string>();
  if (!data) return ids;

  for (const lo of data.learning_outcomes ?? []) {
    for (const id of collectLearningOutcomeAssetIds(lo)) {
      if (id) ids.add(id);
    }
  }

  return ids;
}

export default function AdminCurriculumEditor({ push, selectedCocId, onSelectCocId }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [videoUploadingMap, setVideoUploadingMap] = useState<Record<number, boolean>>({});
  const [contentUploadingMap, setContentUploadingMap] = useState<Record<number, boolean>>({});
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ open: false, title: '', message: '', onConfirm: () => {} });

  const [cocs, setCocs] = useState<CurriculumListItem[]>([]);
  const [doc, setDoc] = useState<CurriculumDoc | null>(null);
  const [persistedDoc, setPersistedDoc] = useState<CurriculumDoc | null>(null);
  const stagedUploadFileIdsRef = useRef<Set<string>>(new Set());

  const selectedNumber = useMemo(() => cocNumberFromId(selectedCocId || 'coc_1'), [selectedCocId]);
  const nextCocNumber = useMemo(() => {
    const highest = cocs.reduce((max, coc) => Math.max(max, cocNumberFromId(coc.id)), 0);
    return Math.max(1, highest + 1);
  }, [cocs]);

  // Warn before leaving with unsaved edits
  const hasUnsavedChanges = useMemo(() => {
    if (!doc && !persistedDoc) return false;
    return JSON.stringify(doc) !== JSON.stringify(persistedDoc);
  }, [doc, persistedDoc]);
  useUnsavedChangesWarning(hasUnsavedChanges);

  const setVideoUploading = (index: number, busy: boolean) => {
    setVideoUploadingMap((prev) => {
      const next = { ...prev };
      if (busy) next[index] = true;
      else delete next[index];
      return next;
    });
  };

  const setContentUploading = (index: number, busy: boolean) => {
    setContentUploadingMap((prev) => {
      const next = { ...prev };
      if (busy) next[index] = true;
      else delete next[index];
      return next;
    });
  };

  const cleanupImageKitFiles = async (fileIds: string[]) => {
    const unique = Array.from(new Set(fileIds.map((id) => sanitizeText(id)).filter(Boolean)));
    if (unique.length === 0) return { failed: 0 };

    const results = await Promise.allSettled(unique.map((id) => deleteImageKitFile(id)));
    const failed = results.filter((result) => result.status === 'rejected').length;
    return { failed };
  };

  const refresh = async () => {
    setLoading(true);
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
      logFriendlyError('Admin curriculum load list', e);
      push(friendlyErrorMessage(e, 'Could not load curriculum.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []); // Run once on mount

  useEffect(() => {
    (async () => {
      if (!selectedCocId) {
        setDoc(null);
        setPersistedDoc(null);
        return;
      }

      setLoading(true);
      try {
        // If the editor switches COC while there are unsaved uploads, clean them up.
        const stagedIds = Array.from(stagedUploadFileIdsRef.current);
        if (stagedIds.length > 0) {
          await cleanupImageKitFiles(stagedIds);
          stagedUploadFileIdsRef.current = new Set();
        }

        const n = cocNumberFromId(selectedCocId);
        const data = await getCurriculumDoc(n);
        const normalized = data ? normalizeCoc(data) : emptyCoc(`COC ${n}`);
        setDoc(cloneCoc(normalized));
        setPersistedDoc(data ? cloneCoc(normalized) : null);
        setVideoUploadingMap({});
        setContentUploadingMap({});
      } catch (e: unknown) {
        logFriendlyError('Admin curriculum load COC', e);
        push(friendlyErrorMessage(e, 'Could not load COC doc.'), 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, [selectedCocId]); // Re-fetch when COC changes

  const addCoc = () => {
    const n = nextCocNumber;
    const id = `coc_${n}`;
    onSelectCocId(id);
    setDoc(emptyCoc(`COC ${n}`));
    setPersistedDoc(null);
    push(`${id} created as draft. Add LOs then click Save.`, 'info');
  };

  const save = async () => {
    if (!doc) return;
    setSaving(true);
    try {
      const sanitized = sanitizeCoc(doc);
      await adminUpsertCurriculumDoc(selectedNumber, sanitized);

      const previousIds = collectCocAssetIds(persistedDoc);
      const nextIds = collectCocAssetIds(sanitized);
      const removedFromPrevious = Array.from(previousIds).filter((id) => !nextIds.has(id));
      const orphanedStaged = Array.from(stagedUploadFileIdsRef.current).filter((id) => !nextIds.has(id));
      const cleanupIds = Array.from(new Set([...removedFromPrevious, ...orphanedStaged]));
      const cleanup = await cleanupImageKitFiles(cleanupIds);

      stagedUploadFileIdsRef.current = new Set();
      setDoc(cloneCoc(sanitized));
      setPersistedDoc(cloneCoc(sanitized));

      if (cleanup.failed > 0) {
        push(`COC saved, but ${cleanup.failed} old media file(s) could not be deleted from ImageKit.`, 'info');
      } else {
        push('COC saved.', 'success');
      }

      await refresh();
    } catch (e: unknown) {
      logFriendlyError('Admin curriculum save', e);
      push(friendlyErrorMessage(e, 'Could not save COC.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    if (!selectedCocId) return;
    setConfirmModal({
      open: true,
      title: 'Delete COC',
      message: `Delete ${selectedCocId}? This cannot be undone.`,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, open: false }));
        setSaving(true);
        try {
          const persistedIds = collectCocAssetIds(persistedDoc || doc);
          const stagedIds = Array.from(stagedUploadFileIdsRef.current);
          await adminDeleteCurriculumDoc(selectedNumber);

          const cleanup = await cleanupImageKitFiles([...persistedIds, ...stagedIds]);
          stagedUploadFileIdsRef.current = new Set();

          if (cleanup.failed > 0) {
            push(`COC deleted, but ${cleanup.failed} media file(s) could not be deleted from ImageKit.`, 'info');
          } else {
            push('COC deleted.', 'success');
          }

          setDoc(null);
          setPersistedDoc(null);
          await refresh();
        } catch (e: unknown) {
          logFriendlyError('Admin curriculum delete', e);
          push(friendlyErrorMessage(e, 'Could not delete COC.'), 'error');
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const updateLo = (idx: number, patch: Partial<LearningOutcome>) => {
    setDoc((prev) => {
      if (!prev) return prev;
      const learningOutcomes = [...prev.learning_outcomes];
      const current = learningOutcomes[idx] ?? emptyLearningOutcome(idx);
      learningOutcomes[idx] = normalizeLearningOutcome({ ...current, ...patch }, idx);
      return { ...prev, learning_outcomes: learningOutcomes };
    });
  };

  const addLo = () => {
    setDoc((prev) => {
      if (!prev) return prev;
      const learningOutcomes = [...prev.learning_outcomes, emptyLearningOutcome(prev.learning_outcomes.length)];
      return { ...prev, learning_outcomes: learningOutcomes };
    });
  };

  const removeLo = async (idx: number) => {
    const removedLo = doc?.learning_outcomes[idx];
    setDoc((prev) => {
      if (!prev) return prev;
      const learningOutcomes = [...prev.learning_outcomes];
      learningOutcomes.splice(idx, 1);
      return { ...prev, learning_outcomes: learningOutcomes };
    });

    if (!removedLo) return;
    const persistedIds = collectCocAssetIds(persistedDoc);
    const transientIds = collectLearningOutcomeAssetIds(removedLo).filter(
      (id) => stagedUploadFileIdsRef.current.has(id) && !persistedIds.has(id)
    );

    if (transientIds.length > 0) {
      const cleanup = await cleanupImageKitFiles(transientIds);
      for (const id of transientIds) stagedUploadFileIdsRef.current.delete(id);
      if (cleanup.failed > 0) {
        push('Removed LO, but some temporary media files could not be cleaned up.', 'info');
      }
    }
  };

  const uploadVideoForLo = async (idx: number, file: File) => {
    if (!file.type.startsWith('video/')) {
      push('Please select a valid video file.', 'error');
      return;
    }

    setVideoUploading(idx, true);
    try {
      const uploaded = await uploadFileToImageKit(file, {
        folder: '/acss-r/videos',
        tags: [`coc-${selectedNumber}`, `lo-${idx + 1}`, 'acss-r-video'],
      });
      stagedUploadFileIdsRef.current.add(uploaded.fileId);
      updateLo(idx, {
        video_source: 'upload',
        video_url: uploaded.url,
        video_file_id: uploaded.fileId,
        youtube_url: '',
        video_id: '',
      });
      push('Video uploaded to ImageKit.', 'success');
    } catch (e: unknown) {
      logFriendlyError('Admin curriculum video upload', e);
      push(friendlyErrorMessage(e, 'Could not upload video.'), 'error');
    } finally {
      setVideoUploading(idx, false);
    }
  };

  const clearUploadedVideo = async (idx: number) => {
    const currentLo = doc?.learning_outcomes[idx];
    if (!currentLo?.video_url) return;

    const fileId = sanitizeText(currentLo.video_file_id);
    updateLo(idx, { video_source: 'upload', video_url: '', video_file_id: '' });

    // For newly-uploaded-but-unsaved files, delete immediately.
    if (fileId && stagedUploadFileIdsRef.current.has(fileId) && !collectCocAssetIds(persistedDoc).has(fileId)) {
      const cleanup = await cleanupImageKitFiles([fileId]);
      stagedUploadFileIdsRef.current.delete(fileId);
      if (cleanup.failed > 0) {
        push('Removed video from form, but ImageKit cleanup failed.', 'info');
      }
    }
  };

  const uploadContentImageForLo = async (idx: number, file: File) => {
    if (!file.type.startsWith('image/')) {
      throw new Error('Please select a valid image file.');
    }

    setContentUploading(idx, true);
    try {
      const uploaded = await uploadFileToImageKit(file, {
        folder: '/acss-r/content-images',
        tags: [`coc-${selectedNumber}`, `lo-${idx + 1}`, 'acss-r-content-image'],
      });
      stagedUploadFileIdsRef.current.add(uploaded.fileId);

      setDoc((prev) => {
        if (!prev) return prev;
        const learningOutcomes = [...prev.learning_outcomes];
        const lo = normalizeLearningOutcome(learningOutcomes[idx], idx);
        const nextImages = [...(lo.content_images ?? [])];
        if (!nextImages.some((asset) => asset.file_id === uploaded.fileId)) {
          nextImages.push({ file_id: uploaded.fileId, url: uploaded.url });
        }
        learningOutcomes[idx] = { ...lo, content_images: nextImages };
        return { ...prev, learning_outcomes: learningOutcomes };
      });

      return { url: uploaded.url };
    } catch (e: unknown) {
      throw e instanceof Error ? e : new Error('Could not upload content image.');
    } finally {
      setContentUploading(idx, false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <div className="surface-card p-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Competencies (COC)</div>
          <button
            onClick={refresh}
            disabled={loading}
            className="btn-soft px-2 py-1 text-xs disabled:opacity-60"
          >
            Refresh
          </button>
        </div>

        <div className="mt-3">
          <button
            onClick={addCoc}
            className="btn-primary w-full"
          >
            + Add COC {nextCocNumber}
          </button>
        </div>

        <div className="mt-3 max-h-[420px] overflow-auto rounded-xl bg-slate-50 dark:bg-slate-800/50">
          {loading ? (
            <div className="p-3 text-sm text-slate-500">Loading…</div>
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
      </div>

      <div className="surface-card p-4">
        {!doc ? (
          <div className="text-sm text-slate-500">Select a COC to edit.</div>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Editing</div>
                <div className="text-sm font-semibold">{selectedCocId || `coc_${selectedNumber}`}</div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={del}
                  disabled={saving}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 active:bg-rose-100 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  Delete
                </button>
                <button
                  onClick={save}
                  disabled={saving}
                  className="btn-primary px-3 py-2 disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>

            <label className="mt-4 block text-sm">
              <div className="field-label">COC title</div>
              <input
                value={doc.title}
                onChange={(e) => setDoc({ ...doc, title: e.target.value })}
                className="input-field"
              />
            </label>

            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Learning Outcomes (LO)</div>
              <button
                onClick={addLo}
                className="rounded-xl px-3 py-2 text-sm font-medium text-sky-600 transition-colors hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/30"
              >
                Add LO
              </button>
            </div>

            <div className="mt-3 space-y-4">
              {doc.learning_outcomes.map((lo, idx) => {
                const videoSource = lo.video_source ?? (lo.video_url ? 'upload' : 'youtube');
                const youtubePreviewUrl = getYouTubeEmbedUrl(lo.youtube_url || lo.video_id);

                return (
                  <div key={`${idx}-${lo.lo_id || 'lo'}`} className="surface-card-soft p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{lo.title || `LO ${idx + 1}`}</div>
                      <button
                        onClick={() => void removeLo(idx)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <label className="text-sm">
                        <div className="field-label">lo_id</div>
                        <input
                          value={lo.lo_id}
                          onChange={(e) => updateLo(idx, { lo_id: e.target.value })}
                          className="input-field"
                        />
                      </label>
                      <label className="text-sm">
                        <div className="field-label">title</div>
                        <input
                          value={lo.title}
                          onChange={(e) => updateLo(idx, { title: e.target.value })}
                          className="input-field"
                        />
                      </label>

                      <label className="text-sm">
                        <div className="field-label">Video source</div>
                        <select
                          value={videoSource}
                          onChange={(e) => {
                            const source = e.target.value;
                            if (source === 'upload') {
                              updateLo(idx, { video_source: 'upload', youtube_url: '', video_id: '' });
                            } else {
                              updateLo(idx, { video_source: 'youtube', video_url: '', video_file_id: '' });
                            }
                          }}
                          className="input-field"
                        >
                          <option value="youtube">YouTube link</option>
                          <option value="upload">Upload video (ImageKit)</option>
                        </select>
                      </label>

                      {videoSource === 'youtube' ? (
                        <label className="text-sm">
                          <div className="field-label">YouTube URL</div>
                          <input
                            value={lo.youtube_url ?? ''}
                            onChange={(e) => updateLo(idx, { youtube_url: e.target.value })}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="input-field"
                          />
                        </label>
                      ) : (
                        <div className="text-sm">
                          <div className="field-label">Upload video</div>
                          <label className="btn-soft w-full cursor-pointer justify-center">
                            {videoUploadingMap[idx] ? 'Uploading…' : 'Upload video (opens file picker)'}
                            <input
                              type="file"
                              accept="video/*"
                              className="hidden"
                              disabled={Boolean(videoUploadingMap[idx])}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.currentTarget.value = '';
                                if (!file) return;
                                await uploadVideoForLo(idx, file);
                              }}
                            />
                          </label>
                          <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                            Select a video file from your device. It will be uploaded to ImageKit.
                          </div>
                        </div>
                      )}
                    </div>

                    {videoSource === 'youtube' && youtubePreviewUrl ? (
                      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200/70 dark:border-slate-700/60">
                        <div className="aspect-video w-full bg-slate-900">
                          <iframe
                            className="h-full w-full"
                            src={youtubePreviewUrl}
                            title={`YouTube preview ${lo.lo_id || idx + 1}`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        </div>
                      </div>
                    ) : null}

                    {videoSource === 'upload' && lo.video_url ? (
                      <div className="mt-3 space-y-2 rounded-xl border border-slate-200/70 p-3 dark:border-slate-700/60">
                        <video
                          controls
                          preload="metadata"
                          className="h-auto w-full rounded-lg bg-slate-900"
                          src={lo.video_url}
                        />
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="truncate">ImageKit video linked</span>
                          <button
                            type="button"
                            className="rounded-lg px-2 py-1 font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                            onClick={() => void clearUploadedVideo(idx)}
                          >
                            Remove video
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-3">
                      <label className="text-sm">
                        <div className="field-label mb-1">Practical Checklist Items (One item per line)</div>
                        <textarea
                          value={lo.practical_criteria ?? ''}
                          onChange={(e) => updateLo(idx, { practical_criteria: e.target.value })}
                          rows={4}
                          placeholder={'e.g.\nI have prepared the tools.\nI have performed safety checks.'}
                          className="input-field font-mono text-xs"
                        />
                      </label>
                    </div>

                    <div className="mt-3">
                      <div className="field-label">Content (Editor + Markdown + Image Upload)</div>
                      <RichTextEditor
                        value={lo.content_text}
                        onChange={(value) => updateLo(idx, { content_text: value })}
                        onUploadImage={async (file) => {
                          try {
                            return await uploadContentImageForLo(idx, file);
                          } catch (e: unknown) {
                            logFriendlyError('Admin curriculum content image upload', e);
                            push(friendlyErrorMessage(e, 'Could not upload image.'), 'error');
                            throw e;
                          }
                        }}
                        onUploadError={() => {
                          // Error toast already emitted in onUploadImage.
                        }}
                        placeholder="Start writing your lesson content..."
                      />
                      <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                        {contentUploadingMap[idx]
                          ? 'Uploading image to ImageKit…'
                          : 'Uploaded content images are tracked and auto-deleted from ImageKit when removed or replaced after Save.'}
                      </div>
                    </div>
                  </div>
                );
              })}
              {doc.learning_outcomes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-400 dark:border-slate-700">
                  No learning outcomes yet. Click “Add LO”.
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>

      {/* Confirmation modal */}
      <ConfirmModal
        open={confirmModal.open}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel="Yes, delete"
        variant="danger"
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
