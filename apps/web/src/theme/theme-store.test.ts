import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTheme } from './apply-theme.ts';
import { THEME_FADE_MS, currentTheme, fadeToTheme, paintCount, subscribeTheme } from './theme-store.ts';

const root = () => document.documentElement;

describe('theme store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
    root().classList.remove('theme-fade');
  });

  it('reads the theme from <html>', () => {
    expect(currentTheme()).toBe('light');
    applyTheme('dark');
    expect(currentTheme()).toBe('dark');
  });

  it('tells listeners when the theme changes and stops after unsubscribing', () => {
    const listener = vi.fn();
    const stop = subscribeTheme(listener);
    applyTheme('dark');
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    applyTheme('light');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('a plain apply counts as painted at once', () => {
    const before = paintCount();
    applyTheme('dark');
    expect(paintCount()).toBe(before + 1);
  });

  it('the fade class goes away after 900 ms and then the colours count as painted', () => {
    const before = paintCount();
    fadeToTheme('dark');
    expect(root()).toHaveClass('theme-fade');
    expect(currentTheme()).toBe('dark');
    expect(paintCount()).toBe(before);
    vi.advanceTimersByTime(THEME_FADE_MS - 1);
    expect(root()).toHaveClass('theme-fade');
    vi.advanceTimersByTime(1);
    expect(root()).not.toHaveClass('theme-fade');
    expect(paintCount()).toBe(before + 1);
  });

  it('a second change restarts the fade', () => {
    const before = paintCount();
    fadeToTheme('dark');
    vi.advanceTimersByTime(500);
    fadeToTheme('light');
    vi.advanceTimersByTime(500);
    expect(root()).toHaveClass('theme-fade');
    expect(paintCount()).toBe(before);
    vi.advanceTimersByTime(400);
    expect(root()).not.toHaveClass('theme-fade');
    expect(paintCount()).toBe(before + 1);
  });

  it('with reduced motion it changes at once', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
    const before = paintCount();
    fadeToTheme('dark');
    expect(root()).not.toHaveClass('theme-fade');
    expect(currentTheme()).toBe('dark');
    expect(paintCount()).toBe(before + 1);
  });

  it('asking for less motion in the middle of a fade ends the fade at once', () => {
    const before = paintCount();
    fadeToTheme('dark');
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
    fadeToTheme('light');
    expect(root()).not.toHaveClass('theme-fade');
    expect(currentTheme()).toBe('light');
    expect(paintCount()).toBe(before + 1);
  });
});
