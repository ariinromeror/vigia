import { i18n } from '../i18n/index.ts';
import type { DemoLang } from './data/lang.ts';

/** The language the page is in now. */
export const demoLanguage = (): DemoLang => (i18n.resolvedLanguage === 'en' ? 'en' : 'es');

/** Calls `handler` each time the visitor changes the language; returns how to stop listening. */
export function onDemoLanguageChange(handler: () => void): () => void {
  i18n.on('languageChanged', handler);
  return () => {
    i18n.off('languageChanged', handler);
  };
}
