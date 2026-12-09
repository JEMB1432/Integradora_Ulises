import { useEffect, useLayoutEffect, useState } from 'react';

type ColorTheme = 'light' | 'dark';
const themeKey = 'aura-color-theme';
const systemTheme = '(prefers-color-scheme: dark)';

function readTheme(): ColorTheme | null {
  try {
    const saved = window.localStorage.getItem(themeKey);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

export function useColorTheme() {
  const [preference, setPreference] = useState(readTheme);
  const [systemIsDark, setSystemIsDark] = useState(() => window.matchMedia(systemTheme).matches);
  const isDark = preference === null ? systemIsDark : preference === 'dark';

  useEffect(() => {
    if (preference !== null) return;
    const query = window.matchMedia(systemTheme);
    const syncTheme = () => setSystemIsDark(query.matches);
    query.addEventListener('change', syncTheme);
    syncTheme();
    return () => query.removeEventListener('change', syncTheme);
  }, [preference]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (preference === null) delete root.dataset.theme;
    else root.dataset.theme = preference;
  }, [preference]);

  function toggleTheme() {
    const nextTheme = isDark ? 'light' : 'dark';
    setPreference(nextTheme);
    try {
      window.localStorage.setItem(themeKey, nextTheme);
    } catch {
      // The theme still works for the current page if storage is unavailable.
    }
  }

  return { isDark, toggleTheme };
}
