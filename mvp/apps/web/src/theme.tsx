import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './auth';

export type ThemePreference = 'auto' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

function storageKey(userId?: number) {
  return `moodstation.theme.${userId ?? 'guest'}`;
}

function readPreference(userId?: number): ThemePreference {
  const stored = localStorage.getItem(storageKey(userId));
  if (stored === 'light' || stored === 'dark' || stored === 'auto') return stored;
  const guest = userId === undefined ? null : localStorage.getItem(storageKey());
  return guest === 'light' || guest === 'dark' || guest === 'auto' ? guest : 'auto';
}

function jakartaHour() {
  const hour = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta',
  }).formatToParts(new Date()).find((part) => part.type === 'hour')?.value;
  return Number(hour ?? new Date().getHours()) % 24;
}

function resolveAutoTheme(): ResolvedTheme {
  const hour = jakartaHour();
  return hour >= 19 || hour < 6 || window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [preference, setPreferenceState] = useState<ThemePreference>(() => readPreference(user?.id));
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => preference === 'auto' ? resolveAutoTheme() : preference);
  const previousUserId = useRef(user?.id);

  useEffect(() => {
    if (previousUserId.current !== undefined && user?.id === undefined) {
      localStorage.setItem(storageKey(), preference);
      previousUserId.current = undefined;
      return;
    }
    const next = readPreference(user?.id);
    setPreferenceState(next);
    setResolvedTheme(next === 'auto' ? resolveAutoTheme() : next);
    previousUserId.current = user?.id;
  }, [user?.id]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const next = preference === 'auto' ? resolveAutoTheme() : preference;
      setResolvedTheme(next);
      document.documentElement.dataset.theme = next;
      document.documentElement.dataset.themePreference = preference;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0a0d0c' : '#dfe9e4');
    };
    applyTheme();
    media.addEventListener('change', applyTheme);
    const timer = window.setInterval(applyTheme, 60_000);
    return () => {
      media.removeEventListener('change', applyTheme);
      window.clearInterval(timer);
    };
  }, [preference]);

  const value = useMemo<ThemeValue>(() => ({
    preference,
    resolvedTheme,
    setPreference(next) {
      localStorage.setItem(storageKey(user?.id), next);
      setPreferenceState(next);
    },
  }), [preference, resolvedTheme, user?.id]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('ThemeProvider is missing.');
  return value;
}
