export type ThemeMode = 'terang' | 'gelap';

export const THEME_STORAGE_KEY = 'pembukuan-tema';

export function resolveSystemDefault(): ThemeMode {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'gelap';
  }
  return 'terang';
}

export function normalizeTheme(raw: string | null): ThemeMode {
  if (raw === 'terang' || raw === 'light') return 'terang';
  if (raw === 'gelap' || raw === 'dark') return 'gelap';
  return resolveSystemDefault();
}

export function loadTheme(): ThemeMode {
  try {
    return normalizeTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return resolveSystemDefault();
  }
}

export function saveTheme(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Abaikan error storage
  }
}

export function applyThemeToDocument(mode: ThemeMode): boolean {
  const isDark = mode === 'gelap';
  const root = document.documentElement;
  if (isDark) {
    root.classList.add('dark');
    root.setAttribute('data-theme', 'dark');
  } else {
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
  }
  return isDark;
}
