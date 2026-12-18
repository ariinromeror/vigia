import { describe, expect, it } from 'vitest';
import type { CheckStatus } from '@vigia/shared';
import { isSlowStreak } from './slow-streak.ts';

const slow = (ms = 4000) => ({ status: 'up' as CheckStatus, durationMs: ms });
const fast = () => ({ status: 'up' as CheckStatus, durationMs: 200 });

describe('isSlowStreak', () => {
  it('4 slow and 1 fast do not alert', () => {
    expect(isSlowStreak([slow(), slow(), slow(), slow(), fast()], 3, 5)).toBe(false);
  });

  it('5 slow in a row count as a streak', () => {
    expect(isSlowStreak([slow(), slow(), slow(), slow(), slow()], 3, 5)).toBe(true);
  });

  it('fewer results than the limit is not a streak', () => {
    expect(isSlowStreak([slow(), slow(), slow(), slow()], 3, 5)).toBe(false);
  });

  it('exactly 3 s is not slow', () => {
    expect(isSlowStreak([slow(3000), slow(3000), slow(3000)], 3, 3)).toBe(false);
    expect(isSlowStreak([slow(3001), slow(3001), slow(3001)], 3, 3)).toBe(true);
  });

  it('a down result cuts the streak', () => {
    const down = { status: 'down' as CheckStatus, durationMs: 9000 };
    expect(isSlowStreak([slow(), slow(), down, slow(), slow()], 3, 5)).toBe(false);
  });

  it('a result without a time cuts the streak', () => {
    const unknown = { status: 'up' as CheckStatus, durationMs: null };
    expect(isSlowStreak([slow(), unknown, slow()], 3, 3)).toBe(false);
  });

  it('only the first `limit` results are looked at', () => {
    expect(isSlowStreak([slow(), slow(), slow(), fast()], 3, 3)).toBe(true);
  });
});
