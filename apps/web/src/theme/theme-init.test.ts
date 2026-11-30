import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { describe, it, expect, vi } from 'vitest';
import { pickLanguage } from '../i18n/pick-language.ts';
import { pickTheme } from './pick-theme.ts';

const script = readFileSync(new URL('../../public/theme-init.js', import.meta.url), 'utf8');

function runInit(opts: { theme?: string; lang?: string; dark: boolean; languages: string[] }) {
  if (opts.theme) localStorage.setItem('vigia.theme', opts.theme);
  if (opts.lang) localStorage.setItem('vigia.lang', opts.lang);
  vi.stubGlobal('matchMedia', () => ({ matches: opts.dark }));
  Object.defineProperty(navigator, 'languages', { value: opts.languages, configurable: true });
  runInThisContext(script);
  return {
    theme: document.documentElement.getAttribute('data-theme'),
    lang: document.documentElement.getAttribute('lang'),
  };
}

describe('public/theme-init.js matches the TypeScript pickers', () => {
  it('stored dark theme', () => {
    const got = runInit({ theme: 'dark', dark: false, languages: ['en-US'] });
    expect(got.theme).toBe(pickTheme('dark', false));
    expect(got.lang).toBe(pickLanguage(null, ['en-US']));
  });
  it('nothing stored, system dark, Spanish browser', () => {
    const got = runInit({ dark: true, languages: ['es-MX'] });
    expect(got.theme).toBe(pickTheme(null, true));
    expect(got.lang).toBe(pickLanguage(null, ['es-MX']));
  });
  it('unknown stored theme, light system, unsupported browser language', () => {
    const got = runInit({ theme: 'rojo', dark: false, languages: ['fr'] });
    expect(got.theme).toBe(pickTheme('rojo', false));
    expect(got.lang).toBe(pickLanguage(null, ['fr']));
  });
});
