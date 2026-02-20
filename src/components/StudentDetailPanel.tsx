import React from 'react';
import clsx from 'clsx';
import type { ProgressDoc, UserProfile } from '../lib/types';
import { clamp } from '../lib/utils';

export default function StudentDetailPanel({
  user,
  progress,
  busy,
  onSendReset,
  onUpdateOverrides,
  onResetProgress,
}: {
  user: { uid: string; profile: UserProfile } | null;
  progress: ProgressDoc[] | null;
  busy: boolean;
  onSendReset: (email: string) => void;
  onUpdateOverrides: (uid: string, patch: Partial<UserProfile>) => void;
  onResetProgress: (uid: string) => void;
}) {
  if (!user) {
    return (
      <div className="surface-card flex h-full min-h-[200px] items-center justify-center p-4">
        <span className="text-xs text-slate-400">Select a student to view details</span>
      </div>
    );
  }

  const initials = (user.profile.displayName || user.profile.email || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="surface-card overflow-hidden !p-0">
      {/* Header */}
      <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-3 dark:border-slate-800/60 dark:bg-slate-800/30">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-cyan-500 text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{user.profile.displayName || '(No name)'}</div>
            <div className="truncate text-[10px] text-slate-400 dark:text-slate-500">{user.profile.email}</div>
          </div>
          <div className={clsx(
            'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
            user.profile.role === 'admin'
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
              : 'bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
          )}>
            {user.profile.role}
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Quick info */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-slate-50/80 px-3 py-2 dark:bg-slate-800/50">
            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">Current COC</div>
            <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{user.profile.current_coc ?? 1}</div>
          </div>
          <div className="rounded-lg bg-slate-50/80 px-3 py-2 dark:bg-slate-800/50">
            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">UID</div>
            <div className="truncate text-[10px] font-mono text-slate-600 dark:text-slate-400">{user.uid}</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-1.5">
          <button
            disabled={busy}
            onClick={() => onSendReset(user.profile.email)}
            className="btn-soft !px-2.5 !py-1.5 !text-[11px] disabled:opacity-60"
          >
            Reset password
          </button>
          <button
            disabled={busy}
            onClick={() => onResetProgress(user.uid)}
            className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/30"
          >
            Clear progress
          </button>
        </div>

        {/* Overrides */}
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs">
            <div className="mb-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">Unlock up to COC</div>
            <input
              type="number"
              key={user.uid + '_unlock'}
              defaultValue={user.profile.manual_unlock_coc ?? ''}
              min={1}
              className="input-field !py-1.5 !text-xs"
              onBlur={(e) => {
                const v = e.target.value === '' ? undefined : clamp(Number(e.target.value), 1, 999);
                onUpdateOverrides(user.uid, { manual_unlock_coc: v as number | undefined });
              }}
            />
          </label>
          <label className="text-xs">
            <div className="mb-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">Lock down to COC</div>
            <input
              type="number"
              key={user.uid + '_lock'}
              defaultValue={user.profile.manual_lock_coc ?? ''}
              min={1}
              className="input-field !py-1.5 !text-xs"
              onBlur={(e) => {
                const v = e.target.value === '' ? undefined : clamp(Number(e.target.value), 1, 999);
                onUpdateOverrides(user.uid, { manual_lock_coc: v as number | undefined });
              }}
            />
          </label>
        </div>

        {/* Progress table */}
        <div>
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Progress</div>
          {!progress ? (
            <div className="mt-2 text-[10px] text-slate-500">Loading...</div>
          ) : progress.length === 0 ? (
            <div className="mt-2 text-[10px] text-slate-500">No progress records yet.</div>
          ) : (
            <div className="mt-2 max-h-[200px] overflow-auto rounded-lg bg-slate-50/80 dark:bg-slate-800/50">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:bg-slate-800/80 dark:text-slate-500">
                  <tr>
                    <th className="px-2.5 py-1.5">LO</th>
                    <th className="px-2.5 py-1.5">Score</th>
                    <th className="px-2.5 py-1.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                  {progress.map((p) => (
                    <tr key={p.lo_id}>
                      <td className="px-2.5 py-1.5 font-mono text-[10px]">{p.lo_id}</td>
                      <td className="px-2.5 py-1.5">{p.score}/20</td>
                      <td className="px-2.5 py-1.5">
                        {p.passed ? (
                          <span className="badge-success !text-[9px] !px-1.5 !py-0">Passed</span>
                        ) : (
                          <span className="badge-neutral !text-[9px] !px-1.5 !py-0">Failed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
