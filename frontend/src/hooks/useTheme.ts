import { useLayoutEffect, useState, useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';

const storageKey = 'greencharge-theme';
const darkPreference = '(prefers-color-scheme: dark)';

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(storageKey);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function systemPrefersDark() {
  return window.matchMedia?.(darkPreference).matches ?? false;
}

function subscribe(onChange: () => void) {
  const query = window.matchMedia?.(darkPreference);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

export function useTheme() {
  const [preference, setPreference] = useState(savedTheme);
  const systemDark = useSyncExternalStore(subscribe, systemPrefersDark);
  const theme = preference ?? (systemDark ? 'dark' : 'light');

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (preference) root.dataset.theme = preference;
    else delete root.dataset.theme;
    return () => {
      delete root.dataset.theme;
    };
  }, [preference]);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setPreference(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // The theme still applies to the current page if storage is disabled.
    }
  }

  return { theme, toggleTheme };
}
