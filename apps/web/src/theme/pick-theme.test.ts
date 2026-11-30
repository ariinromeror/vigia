import { describe, it, expect } from 'vitest';
import { pickTheme } from './pick-theme.ts';
import { applyTheme, chooseTheme } from './apply-theme.ts';

describe('pickTheme', () => {
  it('follows the system when nothing is stored', () => {
    expect(pickTheme(null, true)).toBe('dark');
    expect(pickTheme(null, false)).toBe('light');
  });
  it('prefers the stored choice over the system', () => {
    expect(pickTheme('light', true)).toBe('light');
    expect(pickTheme('dark', false)).toBe('dark');
  });
  it('ignores an unknown stored value', () => {
    expect(pickTheme('rojo', false)).toBe('light');
  });
});

describe('applyTheme and chooseTheme', () => {
  it('applyTheme sets data-theme on <html> without storing', () => {
    applyTheme('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('vigia.theme')).toBeNull();
  });
  it('chooseTheme applies and stores the theme', () => {
    chooseTheme('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('vigia.theme')).toBe('dark');
  });
});
