import { chooseLanguage } from '../i18n/index.ts';

/** Reads ?lang=es|en from the URL search string and applies (and stores) it. Anything else is ignored. */
export function applyLangParam(search: string): void {
  const value = new URLSearchParams(search).get('lang');
  if (value === 'es' || value === 'en') chooseLanguage(value);
}
