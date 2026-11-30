import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { loadConfig } from '../config.ts';
import { sessions } from '../db/schema.ts';
import { testEnv } from '../../test/env.ts';
import { allowedOrigins, safeEqual } from './csrf.ts';

describe('safeEqual', () => {
  it('compares strings safely', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});

describe('allowedOrigins', () => {
  it('allows localhost outside production only', () => {
    const dev = loadConfig(testEnv());
    expect(allowedOrigins(dev)).toContain('http://localhost:3000');
    expect(allowedOrigins(dev)).toContain(ORIGIN);
    const prod = loadConfig(testEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x/y' }));
    expect(allowedOrigins(prod)).toStrictEqual([ORIGIN]);
  });
});

describe('CSRF protection', () => {
  let t: TestApp;
  let cookie: string;
  let csrf: string;
  beforeEach(async () => {
    t = await buildTestApp();
    const res = await login(t);
    cookie = sessionCookie(res);
    csrf = res.json<{ csrfToken: string }>().csrfToken;
  });
  afterEach(async () => {
    await t.close();
  });

  const logout = (headers: Record<string, string>) =>
    t.app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie, ...headers } });

  it('rejects a missing csrf token', async () => {
    const res = await logout({ origin: ORIGIN });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toStrictEqual({ error: 'csrf' });
  });

  it('rejects a foreign Origin', async () => {
    const res = await logout({ origin: 'https://evil.example', 'x-csrf-token': csrf });
    expect(res.statusCode).toBe(403);
  });

  it('rejects a missing Origin', async () => {
    expect((await logout({ 'x-csrf-token': csrf })).statusCode).toBe(403);
  });

  it('logs out with Origin and token', async () => {
    const res = await logout({ origin: ORIGIN, 'x-csrf-token': csrf });
    expect(res.statusCode).toBe(204);
    expect(await t.db.select().from(sessions)).toHaveLength(0);
    const me = await t.app.inject({ method: 'GET', url: '/api/session', headers: { cookie } });
    expect(me.statusCode).toBe(401);
  });

  it('rejects login without Origin', async () => {
    t.clock.now += 60_000;
    expect((await login(t, {}, {})).statusCode).toBe(403);
  });
});
