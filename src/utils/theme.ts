import type { ThemePreference } from '@/types/property';

const COLOR_SCHEME_KEY = 'color-scheme';

export function getStoredThemePreference(): ThemePreference {
  try {
    const val = window.localStorage.getItem(COLOR_SCHEME_KEY);
    if (val === 'dark' || val === 'system' || val === 'light') return val;
    return 'light';
  } catch {
    return 'light';
  }
}

export function getSystemResolvedScheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getEffectiveScheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'system') return getSystemResolvedScheme();
  return pref;
}

export function applyThemePreference(pref: ThemePreference): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const metaValue = pref === 'system' ? 'light dark' : pref;
  if (meta) {
    meta.setAttribute('content', metaValue);
  }

  try {
    if (pref === 'light') {
      window.localStorage.removeItem(COLOR_SCHEME_KEY);
    } else {
      window.localStorage.setItem(COLOR_SCHEME_KEY, pref);
    }
  } catch {
    // ignore storage failures
  }

  const resolved = getEffectiveScheme(pref);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

export function toggleThemeTwoState(currentPref: ThemePreference): ThemePreference {
  const rendered = getEffectiveScheme(currentPref);
  const nextPref: ThemePreference = rendered === 'dark' ? 'light' : 'dark';
  applyThemePreference(nextPref);
  return nextPref;
}
