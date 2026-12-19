import { notifyTheme } from './theme-store.ts';
import type { Theme } from './pick-theme.ts';

export const THEME_STORAGE_KEY = 'vigia.theme';

/** Sets data-theme on <html> without storing anything, and tells whoever shows the theme. */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
  notifyTheme();
}

/** The user picked a theme: apply it and remember it. */
export function chooseTheme(theme: Theme): void {
  applyTheme(theme);
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}
