import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TrafficLight } from '@vigia/shared';
import { badgeSupported, openProblems, showBadge } from './app-badge.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

const light = (reasons: TrafficLight['reasons']): TrafficLight => ({ level: 'red', reasons });

describe('openProblems', () => {
  it('critical and counted problems add up', () => {
    const reasons = [
      { code: 'problem-critical', subject: 'web' },
      { code: 'problem-critical', subject: 'db' },
      { code: 'problems-open', value: 3 },
      { code: 'disk-high' },
    ] as const;
    expect(openProblems(light([...reasons]))).toBe(5);
  });

  it('a light with no problem reasons counts zero', () => {
    expect(openProblems(light([{ code: 'disk-high' }]))).toBe(0);
    expect(openProblems(light([]))).toBe(0);
  });
});

describe('showBadge', () => {
  it('a number is put on the icon', async () => {
    const setAppBadge = vi.fn(() => Promise.resolve());
    const clearAppBadge = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { setAppBadge, clearAppBadge });
    await showBadge(3);
    expect(setAppBadge).toHaveBeenCalledWith(3);
    expect(clearAppBadge).not.toHaveBeenCalled();
  });

  it('zero takes the number away', async () => {
    const setAppBadge = vi.fn(() => Promise.resolve());
    const clearAppBadge = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { setAppBadge, clearAppBadge });
    await showBadge(0);
    expect(clearAppBadge).toHaveBeenCalled();
    expect(setAppBadge).not.toHaveBeenCalled();
  });

  it('without badge support it finishes without failing', async () => {
    vi.stubGlobal('navigator', {});
    expect(badgeSupported()).toBe(false);
    await expect(showBadge(2)).resolves.toBeUndefined();
  });

  it('a refusal from the phone finishes without failing', async () => {
    const setAppBadge = vi.fn(() => Promise.reject(new Error('denied')));
    vi.stubGlobal('navigator', { setAppBadge, clearAppBadge: setAppBadge });
    expect(badgeSupported()).toBe(true);
    await expect(showBadge(2)).resolves.toBeUndefined();
    await expect(showBadge(0)).resolves.toBeUndefined();
  });
});
