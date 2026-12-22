import { describe, expect, it } from 'vitest';
import { expiresIn, formatMean, watchDaysLeft } from './repairs-format.ts';

const NOW = Date.parse('2026-12-21T12:00:00Z');
const at = (ms: number) => new Date(NOW + ms).toISOString();

describe('formatMean', () => {
  it('is null with nothing repaired', () => {
    expect(formatMean(null)).toBeNull();
  });
  it('splits hours and minutes', () => {
    expect(formatMean(130 * 60_000)).toEqual({ hours: 2, minutes: 10 });
    expect(formatMean(45 * 60_000)).toEqual({ hours: 0, minutes: 45 });
  });
});

describe('expiresIn', () => {
  it('counts whole hours, then minutes, and null once it is over', () => {
    expect(expiresIn(at(23.5 * 3_600_000), NOW)).toEqual({ unit: 'hours', value: 23 });
    expect(expiresIn(at(20 * 60_000), NOW)).toEqual({ unit: 'minutes', value: 20 });
    expect(expiresIn(at(0), NOW)).toBeNull();
    expect(expiresIn(at(-1000), NOW)).toBeNull();
  });
});

describe('watchDaysLeft', () => {
  it('counts down from 7 and stops at 0', () => {
    expect(watchDaysLeft(at(-86_400_000), NOW, 7)).toBe(6);
    expect(watchDaysLeft(at(-9 * 86_400_000), NOW, 7)).toBe(0);
    expect(watchDaysLeft(null, NOW, 7)).toBe(7);
  });
});
