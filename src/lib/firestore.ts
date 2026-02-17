import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { CurriculumDoc, ProgressDoc, QuizDoc, ThemeMode, UserProfile } from './types';
import { cocDocId, loKey } from './utils';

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
  await updateDoc(ref, { current_coc });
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
