import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { AppSettings, CurriculumDoc, ProgressDoc, QuizDoc, ThemeMode, UserProfile } from './types';
import { clamp, cocDocId, loKey } from './utils';

export async function getCurriculumDoc(cocNumber: number) {
  const ref = doc(db, 'curriculum', cocDocId(cocNumber));
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return snap.data() as CurriculumDoc;
}

export async function getAllCurriculumDocs() {
  const col = collection(db, 'curriculum');
  const snaps = await getDocs(col);
  const items = snaps.docs
    .map((d) => ({ id: d.id, data: d.data() as CurriculumDoc }))
    .filter((x) => x.data && typeof x.data.title === 'string');

  // Sort by coc number from id (coc_1, coc_2, ...)
  items.sort((a, b) => {
    const an = Number(a.id.replace('coc_', ''));
    const bn = Number(b.id.replace('coc_', ''));
    return an - bn;
  });

  return items;
}

export async function getQuizDoc(cocNumber: number, loId: string) {
  const ref = doc(db, 'quizzes', loKey(cocNumber, loId));
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return snap.data() as QuizDoc;
}

export async function upsertUserProfile(uid: string, profile: UserProfile) {
  const ref = doc(db, 'users', uid);
  await setDoc(ref, profile, { merge: true });
}

export async function updateUserTheme(uid: string, theme: ThemeMode) {
  const ref = doc(db, 'users', uid);
  await updateDoc(ref, { theme });
}

export async function updateUserCurrentCoc(uid: string, current_coc: number) {
  const ref = doc(db, 'users', uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const rawExisting = snap.exists() ? Number((snap.data() as Partial<UserProfile>).current_coc ?? 1) : 1;
    const existing = Number.isFinite(rawExisting) ? rawExisting : 1;
    if (!snap.exists()) {
      tx.set(ref, { current_coc }, { merge: true });
      return;
    }
    if (current_coc > existing) {
      tx.update(ref, { current_coc });
    }
  });
}

export async function writeProgress(uid: string, progress: Omit<ProgressDoc, 'timestamp'>) {
  const ref = doc(db, 'users', uid, 'progress', progress.lo_id);
  const payload: ProgressDoc = {
    ...progress,
    timestamp: serverTimestamp(),
  };
  await setDoc(ref, payload, { merge: true });
}

export async function getProgress(uid: string, cocNumber: number, loId: string) {
  const ref = doc(db, 'users', uid, 'progress', loKey(cocNumber, loId));
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return snap.data() as ProgressDoc;
}

export async function getAllProgress(uid: string) {
  const col = collection(db, 'users', uid, 'progress');
  const snaps = await getDocs(query(col));
  return snaps.docs.map((d) => d.data() as ProgressDoc);
}

// ---------------- Admin / shared settings ----------------

export async function getAppSettings(): Promise<AppSettings> {
  const ref = doc(db, 'settings', 'app');
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    return { passing_percent: 75 };
  }
  const data = snap.data() as Partial<AppSettings>;
  const pp = clamp(Number(data.passing_percent ?? 75), 1, 100);
  return { passing_percent: pp };
}

export async function setAppSettings(settings: AppSettings) {
  const ref = doc(db, 'settings', 'app');
  await setDoc(ref, { passing_percent: clamp(settings.passing_percent, 1, 100) }, { merge: true });
}

export async function adminListUsers() {
  const col = collection(db, 'users');
  const snaps = await getDocs(col);
  return snaps.docs.map((d) => ({ uid: d.id, profile: d.data() as UserProfile }));
}

export async function adminUpdateUser(uid: string, patch: Partial<UserProfile>) {
  const ref = doc(db, 'users', uid);
  await updateDoc(ref, patch as Record<string, unknown>);
}

export async function adminGetUserProgress(uid: string) {
  return await getAllProgress(uid);
}

export async function adminDeleteAllProgress(uid: string) {
  const col = collection(db, 'users', uid, 'progress');
  const snaps = await getDocs(col);
  await Promise.all(snaps.docs.map((d) => deleteDoc(d.ref)));
}

export async function adminUpsertCurriculumDoc(cocNumber: number, data: CurriculumDoc) {
  const ref = doc(db, 'curriculum', cocDocId(cocNumber));
  await setDoc(ref, data, { merge: true });
}

export async function adminDeleteCurriculumDoc(cocNumber: number) {
  const ref = doc(db, 'curriculum', cocDocId(cocNumber));
  await deleteDoc(ref);
}

export async function adminUpsertQuizDoc(cocNumber: number, loId: string, data: QuizDoc) {
  const ref = doc(db, 'quizzes', loKey(cocNumber, loId));
  await setDoc(ref, data, { merge: true });
}

export async function adminDeleteQuizDoc(cocNumber: number, loId: string) {
  const ref = doc(db, 'quizzes', loKey(cocNumber, loId));
  await deleteDoc(ref);
}
