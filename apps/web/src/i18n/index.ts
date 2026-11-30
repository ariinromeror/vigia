import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import es from './locales/es.json';
import type { Language } from './pick-language.ts';

export const LANGUAGE_STORAGE_KEY = 'vigia.lang';

export const i18n = i18next.createInstance();

// Resources are bundled, so initialisation is synchronous (no flash of untranslated text).
void i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en } },
  lng: 'es',
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
});

/** Switches the language and <html lang> without storing anything. */
export function applyLanguage(language: Language): void {
  void i18n.changeLanguage(language);
  document.documentElement.lang = language;
}

/** The user picked a language: apply it and remember it. */
export function chooseLanguage(language: Language): void {
  applyLanguage(language);
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
}
