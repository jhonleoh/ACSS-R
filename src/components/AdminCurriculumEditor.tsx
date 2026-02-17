import { useEffect, useMemo, useState } from 'react';
import type { CurriculumDoc, LearningOutcome } from '../lib/types';
import { adminDeleteCurriculumDoc, adminUpsertCurriculumDoc, getAllCurriculumDocs, getCurriculumDoc } from '../lib/firestore';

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

function emptyLearningOutcome(index: number): LearningOutcome {
  return {
    lo_id: `lo${index + 1}`,
    title: 'New LO',
    video_id: '',
    image_url: '',
    content_text: '',
  };
}

function emptyCoc(title = 'New Competency'): CurriculumDoc {
  return {
    title,
    learning_outcomes: [],
  };
}

function cloneCoc(data: CurriculumDoc): CurriculumDoc {
  return {
    title: data.title ?? '',
    learning_outcomes: (data.learning_outcomes ?? []).map((lo) => ({ ...lo })),
  };
}

export default function AdminCurriculumEditor({ push, selectedCocId, onSelectCocId }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [cocs, setCocs] = useState<CurriculumListItem[]>([]);
  const [doc, setDoc] = useState<CurriculumDoc | null>(null);

  const selectedNumber = useMemo(() => cocNumberFromId(selectedCocId || 'coc_1'), [selectedCocId]);
  const nextCocNumber = useMemo(() => {
    const highest = cocs.reduce((max, coc) => Math.max(max, cocNumberFromId(coc.id)), 0);
    return Math.max(1, highest + 1);
  }, [cocs]);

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
      const message = e instanceof Error ? e.message : 'Could not load curriculum.';
      push(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      if (!selectedCocId) {
        setDoc(null);
        return;
      }
      setLoading(true);
      try {
        const n = cocNumberFromId(selectedCocId);
        const data = await getCurriculumDoc(n);
        setDoc(data ? cloneCoc(data) : emptyCoc(`COC ${n}`));
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Could not load COC doc.';
        push(message, 'error');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCocId]);

  const addCoc = () => {
    const n = nextCocNumber;
    const id = `coc_${n}`;
    onSelectCocId(id);
    setDoc(emptyCoc(`COC ${n}`));
    push(`${id} created as draft. Add LOs then click Save.`, 'info');
  };

  const save = async () => {
    if (!doc) return;
    setSaving(true);
    try {
      await adminUpsertCurriculumDoc(selectedNumber, doc);
      push('COC saved.', 'success');
      await refresh();
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Could not save COC.';
      push(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    if (!selectedCocId) return;
    if (!confirm(`Delete ${selectedCocId}? This cannot be undone.`)) return;
    setSaving(true);
    try {
      await adminDeleteCurriculumDoc(selectedNumber);
      push('COC deleted.', 'success');
      setDoc(null);
      await refresh();
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Could not delete COC.';
      push(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateLo = (idx: number, patch: Partial<LearningOutcome>) => {
    setDoc((prev) => {
      if (!prev) return prev;
      const learningOutcomes = [...prev.learning_outcomes];
      const current = learningOutcomes[idx] ?? emptyLearningOutcome(idx);
      learningOutcomes[idx] = { ...current, ...patch };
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

  const removeLo = (idx: number) => {
    setDoc((prev) => {
      if (!prev) return prev;
      const learningOutcomes = [...prev.learning_outcomes];
      learningOutcomes.splice(idx, 1);
      return { ...prev, learning_outcomes: learningOutcomes };
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <div className="rounded-2xl bg-white p-3 shadow-lg shadow-slate-200/50 dark:bg-slate-900 dark:shadow-slate-900/30">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Competencies (COC)</div>
          <button
            onClick={refresh}
            disabled={loading}
            className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          >
            Refresh
          </button>
        </div>

        <div className="mt-3">
          <button
            onClick={addCoc}
            className="w-full rounded-xl bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
          >
            Add COC {nextCocNumber}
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
                        ? 'bg-indigo-50/70 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-300'
                        : 'text-slate-700 hover:bg-indigo-50/50 dark:text-slate-300 dark:hover:bg-indigo-950/20'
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

      <div className="rounded-2xl bg-white p-4 shadow-lg shadow-slate-200/50 dark:bg-slate-900 dark:shadow-slate-900/30">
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
                  className="rounded-xl px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  Delete
                </button>
                <button
                  onClick={save}
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>

            <label className="mt-4 block text-sm">
              <div className="text-xs text-slate-500 dark:text-slate-400">COC title</div>
              <input
                value={doc.title}
                onChange={(e) => setDoc({ ...doc, title: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
              />
            </label>

            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">Learning Outcomes (LO)</div>
              <button
                onClick={addLo}
                className="rounded-xl px-3 py-2 text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/30"
              >
                Add LO
              </button>
            </div>

            <div className="mt-3 space-y-3">
              {doc.learning_outcomes.map((lo, idx) => (
                <div key={`${idx}-${lo.lo_id || 'lo'}`} className="rounded-2xl bg-gradient-to-br from-white to-slate-50 p-3 shadow-md dark:from-slate-800 dark:to-slate-800/60">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{lo.title || `LO ${idx + 1}`}</div>
                    <button
                      onClick={() => removeLo(idx)}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <label className="text-sm">
                      <div className="text-xs text-slate-500 dark:text-slate-400">lo_id</div>
                      <input
                        value={lo.lo_id}
                        onChange={(e) => updateLo(idx, { lo_id: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                      />
                    </label>
                    <label className="text-sm">
                      <div className="text-xs text-slate-500 dark:text-slate-400">title</div>
                      <input
                        value={lo.title}
                        onChange={(e) => updateLo(idx, { title: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                      />
                    </label>
                    <label className="text-sm">
                      <div className="text-xs text-slate-500 dark:text-slate-400">YouTube video id</div>
                      <input
                        value={lo.video_id}
                        onChange={(e) => updateLo(idx, { video_id: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                      />
                    </label>
                    <label className="text-sm">
                      <div className="text-xs text-slate-500 dark:text-slate-400">Image URL (Imgur/Drive public link)</div>
                      <input
                        value={lo.image_url ?? ''}
                        onChange={(e) => updateLo(idx, { image_url: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                      />
                    </label>
                  </div>

                  <label className="mt-3 block text-sm">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Content (Markdown)</div>
                    <textarea
                      value={lo.content_text}
                      onChange={(e) => updateLo(idx, { content_text: e.target.value })}
                      rows={6}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
                    />
                  </label>
                </div>
              ))}
              {doc.learning_outcomes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-400 dark:border-slate-700">
                  No learning outcomes yet. Click “Add LO”.
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
