export type Theme = 'light' | 'dark';

/** Same rule as public/theme-init.js: stored choice, else the system preference. */
export function pickTheme(stored: string | null, systemPrefersDark: boolean): Theme {
  if (stored === 'light' || stored === 'dark') return stored;
  return systemPrefersDark ? 'dark' : 'light';
}
