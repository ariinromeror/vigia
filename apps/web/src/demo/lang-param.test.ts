import { describe, it, expect, afterEach } from 'vitest';
import { applyLanguage, i18n } from '../i18n/index.ts';
import { applyLangParam } from './lang-param.ts';

afterEach(() => {
  localStorage.clear();
  applyLanguage('es');
});

describe('applyLangParam', () => {
  it('lang param en switches to English', () => {
    applyLangParam('?lang=en');
    expect(i18n.resolvedLanguage).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('vigia.lang')).toBe('en');
  });

  it('lang param es switches to Spanish', () => {
    applyLanguage('en');
    applyLangParam('?lang=es');
    expect(i18n.resolvedLanguage).toBe('es');
    expect(document.documentElement.lang).toBe('es');
    expect(localStorage.getItem('vigia.lang')).toBe('es');
  });

  it('an unknown lang value is ignored', () => {
    applyLangParam('?lang=fr');
    expect(i18n.resolvedLanguage).toBe('es');
    expect(localStorage.getItem('vigia.lang')).toBeNull();
  });

  it('no lang param changes nothing', () => {
    applyLangParam('');
    expect(i18n.resolvedLanguage).toBe('es');
    expect(localStorage.getItem('vigia.lang')).toBeNull();
  });
});
