import fastifyCookie from '@fastify/cookie';
import fastify from 'fastify';
import { sessions, users } from '@vigia/db';
import { BACKGROUND_RELOAD_HEADER } from '@vigia/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { registerSessionHook } from './session-hook.ts';
import { createSession } from './sessions.ts';

const MIN = 60_000;
const BACKGROUND = { [BACKGROUND_RELOAD_HEADER]: '1' };

let t: TestApp;
let cookie: string;
let startMs: number;

beforeEach(async () => {
  t = await buildTestApp();
  startMs = t.clock.now;
  const [user] = await t.db.select().from(users);
  if (!user) throw new Error('test: no user seeded');
  const { token } = await createSession(t.db, user.id, startMs, { ip: '127.0.0.1', userAgent: null });
  cookie = `sid=${token}`;
});
afterEach(async () => {
  await t.close();
});

async function call(method: 'GET' | 'POST', headers: Record<string, string> = {}) {
  const app = fastify();
  await app.register(fastifyCookie);
  registerSessionHook(app, { db: t.db, cookieName: 'sid', clock: () => t.clock.now });
  app.route({ method: ['GET', 'POST'], url: '/api/x', handler: (request) => Promise.resolve({ user: request.session?.username ?? null }) });
  const res = await app.inject({ method, url: '/api/x', headers: { cookie, ...headers } });
  await app.close();
  return res.json<{ user: string | null }>().user;
}

const lastSeen = async () => (await t.db.select().from(sessions))[0]?.lastSeenAt.getTime();

describe('session hook and background reloads', () => {
  it('serves a background reload without renewing the session', async () => {
    t.clock.now = startMs + 10 * MIN;
    expect(await call('GET', BACKGROUND)).toBe('arin');
    expect(await lastSeen()).toBe(startMs);
  });

  it('lets an unattended tab reach the idle limit', async () => {
    t.clock.now = startMs + 20 * MIN;
    await call('GET', BACKGROUND);
    t.clock.now = startMs + 31 * MIN;
    expect(await call('GET', BACKGROUND)).toBeNull();
  });

  it('still renews on a request the person made', async () => {
    t.clock.now = startMs + 10 * MIN;
    await call('GET');
    expect(await lastSeen()).toBe(t.clock.now);
  });

  it('ignores the mark on anything that is not a read', async () => {
    t.clock.now = startMs + 10 * MIN;
    await call('POST', BACKGROUND);
    expect(await lastSeen()).toBe(t.clock.now);
  });
});
