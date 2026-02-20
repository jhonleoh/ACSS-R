import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import type { ThemeMode, UserProfile } from '../lib/types';
import { adminEmailList, getLocalTheme } from '../lib/utils';

type AuthContextValue = {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  setProfileThemeLocal: (theme: ThemeMode) => void;
  setProfileCurrentCocLocal: (current_coc: number) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function deriveDisplayName(email: string) {
  const namePart = email.split('@')[0] ?? 'Student';
  return namePart.replace(/[._-]+/g, ' ').trim() || 'Student';
}

async function ensureUserProfile(u: User): Promise<UserProfile> {
  const uid = u.uid;
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);

  const adminEmails = adminEmailList();
  const email = u.email ?? '';

  if (snap.exists()) {
    const data = snap.data() as Partial<UserProfile>;
    // Fill missing fields defensively.
    const profile: UserProfile = {
      displayName: data.displayName ?? u.displayName ?? deriveDisplayName(email),
      email: data.email ?? email,
      role: data.role ?? (adminEmails.includes(email) ? 'admin' : 'student'),
      current_coc: typeof data.current_coc === 'number' ? data.current_coc : 1,
      theme: (data.theme as ThemeMode) ?? getLocalTheme(),
    };

    // Merge back to keep schema consistent.
    await setDoc(ref, profile, { merge: true });
    return profile;
  }

  const profile: UserProfile = {
    displayName: u.displayName ?? deriveDisplayName(email),
    email,
    role: adminEmails.includes(email) ? 'admin' : 'student',
    current_coc: 1,
    theme: getLocalTheme(),
  };
  await setDoc(ref, profile, { merge: true });
  return profile;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      try {
        setLoading(true);
        setUser(u);
        if (!u) {
          setProfile(null);
          return;
        }
        const p = await ensureUserProfile(u);
        setProfile(p);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const isAdmin = useMemo(() => {
    const email = user?.email ?? '';
    return adminEmailList().includes(email) || profile?.role === 'admin';
  }, [user?.email, profile?.role]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string, displayName?: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName) {
      await updateProfile(cred.user, { displayName });
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const setProfileThemeLocal = useCallback((theme: ThemeMode) => {
    setProfile((prev) => (prev ? { ...prev, theme } : prev));
  }, []);

  const setProfileCurrentCocLocal = useCallback((current_coc: number) => {
    setProfile((prev) => (prev ? { ...prev, current_coc } : prev));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      isAdmin,
      signInWithGoogle,
      signUpWithEmail,
      signInWithEmail,
      resetPassword,
      logout,
      setProfileThemeLocal,
      setProfileCurrentCocLocal,
    }),
    [user, profile, loading, isAdmin, signInWithGoogle, signUpWithEmail, signInWithEmail, resetPassword, logout, setProfileThemeLocal, setProfileCurrentCocLocal]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
