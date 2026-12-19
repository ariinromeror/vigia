import { chooseLanguage } from '../i18n/index.ts';
import type { Language } from '../i18n/pick-language.ts';

/** How long the panel takes to appear again after a language change (matches `theme-fade.css`). */
const LANG_FADE_MS = 200;
let timer: ReturnType<typeof setTimeout> | undefined;

/** A text cannot fade colour by colour, so the language changes and the panel appears again. */
export function fadeToLanguage(language: Language): void {
  const root = document.documentElement;
  root.classList.add('lang-fade');
  chooseLanguage(language);
  clearTimeout(timer);
  timer = setTimeout(() => {
    root.classList.remove('lang-fade');
  }, LANG_FADE_MS);
}
