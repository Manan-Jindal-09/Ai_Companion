const THEME_STORAGE_KEY = 'aria_theme';
const THEME_VALUES = new Set(['dark', 'light', 'auto', 'cinematic']);

const getSystemTheme = () =>
  window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

export const normalizeTheme = (theme) =>
  THEME_VALUES.has(theme) ? theme : 'dark';

export const getStoredTheme = () =>
  normalizeTheme(localStorage.getItem(THEME_STORAGE_KEY));

export const applyTheme = (theme) => {
  const normalizedTheme = normalizeTheme(theme);
  const resolvedTheme = normalizedTheme === 'auto'
    ? getSystemTheme()
    : normalizedTheme === 'cinematic'
      ? 'dark'
      : normalizedTheme;
  const variant = normalizedTheme === 'cinematic' ? 'cinematic' : resolvedTheme;
  const root = document.documentElement;

  root.dataset.themePreference = normalizedTheme;
  root.dataset.theme = resolvedTheme;
  root.dataset.themeVariant = variant;
  root.style.colorScheme = resolvedTheme;
  localStorage.setItem(THEME_STORAGE_KEY, normalizedTheme);
  window.dispatchEvent(new CustomEvent('aria-theme-change', {
    detail: { preference: normalizedTheme, resolvedTheme, variant },
  }));

  return resolvedTheme;
};

export const watchSystemTheme = (callback) => {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
  const handler = () => callback(getSystemTheme());

  if (mediaQuery.addEventListener) {
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }

  mediaQuery.addListener(handler);
  return () => mediaQuery.removeListener(handler);
};
