import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { sessions } from '@vigia/db';
import { isSessionAlive } from './session-lifetime.ts';
import { hashToken } from './sessions.ts';

const MIN = 60_000;
const HOUR = 60 * MIN;

describe('isSessionAlive', () => {
  const base = new Date(1_000_000);
  const far = new Date(1_000_000 + 12 * HOUR);

  it('is false at exactly 30 minutes idle', () => {
    expect(isSessionAlive({ kind: 'password', lastSeenAt: base, expiresAt: far }, 1_000_000 + 30 * MIN)).toBe(false);
  });

  it('is true just under 30 minutes idle', () => {
    expect(isSessionAlive({ kind: 'password', lastSeenAt: base, expiresAt: far }, 1_000_000 + 30 * MIN - 1)).toBe(
      true,
    );
  });
});

describe('hashToken', () => {
  it('is deterministic 64-char hex', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('session lifetime through the API', () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await buildTestApp();
  });
  afterEach(async () => {
    await t.close();
  });

  const me = (cookie: string) =>
    t.app.inject({ method: 'GET', url: '/api/session', headers: { cookie } });

  it('stays alive after 29 minutes', async () => {
    const cookie = sessionCookie(await login(t));
    t.clock.now += 29 * MIN;
    expect((await me(cookie)).statusCode).toBe(200);
  });

  it('dies after 31 idle minutes and the row is deleted', async () => {
    const cookie = sessionCookie(await login(t));
    t.clock.now += 31 * MIN;
    expect((await me(cookie)).statusCode).toBe(401);
    expect(await t.db.select().from(sessions)).toHaveLength(0);
  });

  it('dies at the 12 hour cap even when used every 20 minutes', async () => {
    const cookie = sessionCookie(await login(t));
    const start = t.clock.now;
    for (let at = 20 * MIN; at <= 11 * HOUR + 40 * MIN; at += 20 * MIN) {
      t.clock.now = start + at;
      expect((await me(cookie)).statusCode).toBe(200);
    }
    t.clock.now = start + 12 * HOUR + MIN;
    expect((await me(cookie)).statusCode).toBe(401);
  });
});
