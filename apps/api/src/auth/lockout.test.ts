import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, login } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { users } from '../db/schema.ts';
import { lockMinutes, nextLockState, retryAfterSeconds } from './lockout.ts';

describe('lockMinutes', () => {
  it.each([
    [4, 0],
    [5, 1],
    [6, 2],
    [7, 4],
    [11, 60],
    [20, 60],
  ])('failed=%i gives %i minutes', (failed, minutes) => {
    expect(lockMinutes(failed)).toBe(minutes);
  });
});

describe('nextLockState', () => {
  it('counts the failure without locking below 5', () => {
    expect(nextLockState(2, 1000)).toStrictEqual({ failedLogins: 3, lockedUntil: null });
  });

  it('locks from the 5th failure', () => {
    const state = nextLockState(4, 1000);
    expect(state.failedLogins).toBe(5);
    expect(state.lockedUntil).toStrictEqual(new Date(1000 + 60_000));
  });
});

describe('retryAfterSeconds', () => {
  it('rounds up to whole seconds', () => {
    expect(retryAfterSeconds(new Date(10_500), 10_000)).toBe(1);
    expect(retryAfterSeconds(new Date(70_000), 10_000)).toBe(60);
  });
});

describe('lockout through the login route', () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await buildTestApp();
  });
  afterEach(async () => {
    await t.close();
  });

  it('locks after 5 failures, even for the right password, then unlocks', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await login(t, { password: 'wrong password!' })).statusCode).toBe(401);
    }
    const locked = await login(t);
    expect(locked.statusCode).toBe(429);
    const body = locked.json<{ error: string; retryAfterSeconds: number }>();
    expect(body.error).toBe('locked');
    expect(body.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(body.retryAfterSeconds).toBeLessThanOrEqual(60);

    t.clock.now += 61_000;
    expect((await login(t)).statusCode).toBe(200);
    const rows = await t.db.select().from(users);
    expect(rows[0]?.failedLogins).toBe(0);
    expect(rows[0]?.lockedUntil).toBeNull();
  });
});
