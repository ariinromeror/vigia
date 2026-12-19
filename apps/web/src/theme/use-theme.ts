import { useSyncExternalStore } from 'react';
import type { Theme } from './pick-theme.ts';
import { currentTheme, paintCount, subscribeTheme } from './theme-store.ts';

/** The theme now on <html>. Every switch reads it, so two on one page never disagree. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, currentTheme);
}

/** Changes when the colours are final (after a fade): the cue to repaint anything drawn with them. */
export function useThemePaint(): number {
  return useSyncExternalStore(subscribeTheme, paintCount);
}
