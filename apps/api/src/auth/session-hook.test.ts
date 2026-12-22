import fastifyCookie from '@fastify/cookie';
import fastify from 'fastify';
import type { Db } from '@vigia/db';
import { describe, expect, it } from 'vitest';
import { registerSessionHook } from './session-hook.ts';

/** A database that explodes when touched: the hook only reaches it when it reads the cookie. */
const explodingDb = new Proxy({}, { get: () => { throw new Error('the session hook read the cookie'); } }) as unknown as Db;

async function app() {
  const a = fastify();
  await a.register(fastifyCookie);
  registerSessionHook(a, { db: explodingDb, cookieName: 'sid', clock: () => 0 });
  a.get('/api/repairer/whoami', (request) => Promise.resolve({ session: request.session }));
  a.get('/api/problems', () => Promise.resolve({ ok: true }));
  return a;
}

describe('session hook and the repairer prefix', () => {
  it('does not read the cookie under /api/repairer/', async () => {
    const a = await app();
    const res = await a.inject({ method: 'GET', url: '/api/repairer/whoami', headers: { cookie: 'sid=abc' } });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ session: null });
    await a.close();
  });

  it('still reads the cookie on the other routes', async () => {
    const a = await app();
    const res = await a.inject({ method: 'GET', url: '/api/problems', headers: { cookie: 'sid=abc' } });
    expect(res.statusCode).toBe(500);
    await a.close();
  });
});
