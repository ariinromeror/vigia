import { chooseTheme } from './apply-theme.ts';
import type { Theme } from './pick-theme.ts';

/** How long the colours take to change (matches `theme-fade.css`). */
export const THEME_FADE_MS = 900;
const FADE_CLASS = 'theme-fade';

const listeners = new Set<() => void>();
let paints = 0;
let fading = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function emit(): void {
  for (const listener of listeners) listener();
}

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The theme written on <html>: the one thing every switch and the lamp agree on. */
export function currentTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Called by `applyTheme`. While a fade runs the colours are not final yet, so nothing is painted. */
export function notifyTheme(): void {
  if (!fading) paints += 1;
  emit();
}

/** Goes up when the colours are final: at once, or when the fade ends. Charts repaint on it. */
export function paintCount(): number {
  return paints;
}

/** Changes the theme with a soft fade, or at once when the person asked for less motion. */
export function fadeToTheme(theme: Theme): void {
  if (reducedMotion()) {
    clearTimeout(timer);
    fading = false;
    document.documentElement.classList.remove(FADE_CLASS);
    chooseTheme(theme);
    return;
  }
  fading = true;
  document.documentElement.classList.add(FADE_CLASS);
  chooseTheme(theme);
  clearTimeout(timer);
  timer = setTimeout(() => {
    fading = false;
    document.documentElement.classList.remove(FADE_CLASS);
    paints += 1;
    emit();
  }, THEME_FADE_MS);
}
