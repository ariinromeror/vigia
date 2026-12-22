import { describe, expect, it, vi } from 'vitest';
import { applyLanguage } from '../i18n/index.ts';
import { demoLanguage, onDemoLanguageChange } from './demo-language.ts';

describe('demo language', () => {
  it('is the language of the page', () => {
    applyLanguage('en');
    expect(demoLanguage()).toBe('en');
    applyLanguage('es');
    expect(demoLanguage()).toBe('es');
  });

  it('tells when it changes, already with the new one, and stops when asked', () => {
    const handler = vi.fn(() => demoLanguage());
    const stop = onDemoLanguageChange(handler);
    applyLanguage('en');
    expect(handler).toHaveReturnedWith('en');
    stop();
    applyLanguage('es');
    expect(handler).toHaveBeenCalledOnce();
  });
});
