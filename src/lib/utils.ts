import type { ThemeMode } from './types';

export function getLocalTheme(): ThemeMode {
  const raw = localStorage.getItem('acssr_theme');
  return raw === 'dark' ? 'dark' : 'light';
}

export function cocDocId(cocNumber: number) {
  return `coc_${cocNumber}`;
}

export function loKey(cocNumber: number, loId: string) {
  // Firestore doc ids for quizzes/progress. Example: coc1_lo1
  return `coc${cocNumber}_${loId}`;
}

export function hashAnswer(text: string): string {
  // Lightweight deterministic hash for client-side answer obfuscation.
  const normalized = `acssr_v1|${String(text ?? '').trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function parseCocNumberFromDocId(docId: string): number | null {
  const m = docId.match(/^coc_(\d+)$/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function percent(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function safeNumber(input: string | undefined, fallback: number) {
  if (!input) return fallback;
  const n = Number(input);
  return Number.isFinite(n) ? n : fallback;
}

export function adminEmailList(): string[] {
  const raw = (import.meta.env.VITE_ADMIN_EMAILS as string | undefined) ?? '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function effectiveUnlockedCoc(profile: { current_coc: number; manual_unlock_coc?: number; manual_lock_coc?: number }) {
  const base = Number.isFinite(profile.current_coc) ? profile.current_coc : 1;
  const manualUnlock = profile.manual_unlock_coc;
  const manualLock = profile.manual_lock_coc;
  // Fix: typeof check before Number.isFinite to handle undefined properly
  const unlocked = Math.max(base, typeof manualUnlock === 'number' && Number.isFinite(manualUnlock) ? manualUnlock : 1);
  const lockedCap = typeof manualLock === 'number' && Number.isFinite(manualLock) ? manualLock : Number.POSITIVE_INFINITY;
  return Math.max(1, Math.min(unlocked, lockedCap));
}
