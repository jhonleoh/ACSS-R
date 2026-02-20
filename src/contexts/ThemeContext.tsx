import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ThemeMode } from '../lib/types';
import { updateUserTheme } from '../lib/firestore';
import { useAuth } from './AuthContext';
import { getLocalTheme } from '../lib/utils';

type ThemeContextValue = {
  theme: ThemeMode;
  toggleTheme: () => Promise<void>;
  setTheme: (mode: ThemeMode) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeToDom(theme: ThemeMode) {
  const root = document.documentElement;
  if (theme === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, setProfileThemeLocal } = useAuth();
  const [theme, setThemeState] = useState<ThemeMode>(() => getLocalTheme());

  // If profile theme exists, prefer it, but still respect localStorage first.
  useEffect(() => {
    if (!profile?.theme) return;
    // Sync local state with profile only if they differ.
    if (profile.theme !== theme) {
      setThemeState(profile.theme);
      localStorage.setItem('acssr_theme', profile.theme);
    }
  }, [profile?.theme]); // theme is intentionally omitted to avoid loops

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const setTheme = useCallback(async (mode: ThemeMode) => {
    // 1) Save preference to localStorage first (requirement)
    localStorage.setItem('acssr_theme', mode);
    setThemeState(mode);
    setProfileThemeLocal(mode);

    // 2) Sync to Firestore if logged in
    if (user) {
      try {
        await updateUserTheme(user.uid, mode);
      } catch {
        // If Firestore write fails (offline/permissions), keep local preference.
      }
    }
  }, [user, setProfileThemeLocal]);

  const toggleTheme = useCallback(async () => {
    setThemeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('acssr_theme', next);
      setProfileThemeLocal(next);
      if (user) {
        updateUserTheme(user.uid, next).catch(() => {});
      }
      return next;
    });
  }, [user, setProfileThemeLocal]);

  const value = useMemo(() => ({ theme, toggleTheme, setTheme }), [theme, toggleTheme, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
