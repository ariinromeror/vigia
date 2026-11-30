import { describe, it, expect } from 'vitest';
import { pickLanguage } from './pick-language.ts';

describe('pickLanguage', () => {
  it('uses Spanish when the browser prefers a Spanish variant', () => {
    expect(pickLanguage(null, ['es-MX'])).toBe('es');
  });
  it('uses the first supported browser language', () => {
    expect(pickLanguage(null, ['fr-FR', 'en-GB'])).toBe('en');
  });
  it('falls back to English when no browser language is supported', () => {
    expect(pickLanguage(null, ['fr'])).toBe('en');
  });
  it('falls back to English when the browser lists no language', () => {
    expect(pickLanguage(null, [])).toBe('en');
  });
  it('prefers the stored choice over the browser', () => {
    expect(pickLanguage('es', ['en-US'])).toBe('es');
  });
  it('ignores an unknown stored value', () => {
    expect(pickLanguage('xx', ['es'])).toBe('es');
  });
});
