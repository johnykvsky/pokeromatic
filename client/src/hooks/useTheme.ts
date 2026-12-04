import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'pokerosan_theme';
const THEME_EVENT = 'pokerosan:theme-change';

function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'auto';
}

export function getStoredThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return isValidThemeMode(raw) ? raw : 'auto';
  } catch {
    return 'auto';
  }
}

export function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  if (mode === 'auto') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  }
  return mode;
}

export function applyThemeToDocument(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveThemeMode(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
  }
  return resolved;
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => getStoredThemeMode());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => applyThemeToDocument(getStoredThemeMode()));

  useEffect(() => {
    setResolved(applyThemeToDocument(mode));
  }, [mode]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      if (getStoredThemeMode() === 'auto') {
        setResolved(applyThemeToDocument('auto'));
      }
    };
    const handleCustomSync = () => {
      const next = getStoredThemeMode();
      setModeState(next);
      setResolved(applyThemeToDocument(next));
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        handleCustomSync();
      }
    };

    mq.addEventListener('change', handleMediaChange);
    window.addEventListener(THEME_EVENT, handleCustomSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      mq.removeEventListener('change', handleMediaChange);
      window.removeEventListener(THEME_EVENT, handleCustomSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setThemeMode = useCallback((next: ThemeMode) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage failures
    }
    setModeState(next);
    setResolved(applyThemeToDocument(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(THEME_EVENT));
    }
  }, []);

  return { mode, resolved, setThemeMode };
}
