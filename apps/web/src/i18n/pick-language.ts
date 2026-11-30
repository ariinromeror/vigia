export type Language = 'es' | 'en';

/** Same rule as public/theme-init.js: stored choice, else first supported browser language, else English. */
export function pickLanguage(stored: string | null, browserLanguages: readonly string[]): Language {
  if (stored === 'es' || stored === 'en') return stored;
  for (const entry of browserLanguages) {
    const lower = entry.toLowerCase();
    if (lower.startsWith('es')) return 'es';
    if (lower.startsWith('en')) return 'en';
  }
  return 'en';
}
