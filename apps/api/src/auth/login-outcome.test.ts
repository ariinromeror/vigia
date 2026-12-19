import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { passkeys, servers, sessions, users } from '@vigia/db';
import { buildTestApp, ORIGIN } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { auditRows } from '../../test/audit-rows.ts';
import { createLoginOutcome } from './login-outcome.ts';
import { registerSessionHook } from './session-hook.ts';
import fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';

// The routes of sign-in are tested through the API (routes.test.ts, passkey-login.test.ts).
// This file checks the shared piece on its own, with a bare Fastify app.

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

async function outcomeApp(passkeyId?: string) {
  const [user] = await t.db.select().from(users);
  const [server] = await t.db.select().from(servers);
  if (!user || !server) throw new Error('test: seed missing');
  const app = fastify();
  await app.register(fastifyCookie);
  registerSessionHook(app, { db: t.db, cookieName: t.config.sessionCookieName, clock: () => t.clock.now });
  const outcome = createLoginOutcome({
    db: t.db,
    serverId: server.id,
    config: t.config,
    clock: () => t.clock.now,
    log: { error: () => undefined },
  });
  app.post('/ok', async (request, reply) =>
    outcome.succeed(request, reply, { userId: user.id, username: user.username, ...(passkeyId ? { passkeyId } : {}) }, t.clock.now),
  );
  app.post('/bad', async (request, reply) => {
    await outcome.fail(request, t.clock.now);
    return reply.code(401).send({ error: 'invalid_credentials' });
  });
  return { app, user, server };
}

describe('createLoginOutcome', () => {
  it('a password success opens a session cookie without Max-Age and audits login.ok', async () => {
    const { app } = await outcomeApp();
    const res = await app.inject({ method: 'POST', url: '/ok', headers: { origin: ORIGIN } });
    expect(res.statusCode).toBe(200);
    const raw = res.headers['set-cookie'];
    const cookie = (Array.isArray(raw) ? raw : [String(raw)]).find((c) => c.startsWith(t.config.sessionCookieName)) ?? '';
    expect(cookie).not.toContain('Max-Age');
    expect((await t.db.select().from(sessions))[0]).toMatchObject({ kind: 'password', passkeyId: null });
    expect((await auditRows(t.db, 'login.ok'))[0]).toMatchObject({ detail: {} });
  });

  it('a passkey success opens a 90 day cookie and audits method passkey', async () => {
    const { app, user, server } = await outcomeApp();
    const [key] = await t.db
      .insert(passkeys)
      .values({ serverId: server.id, userId: user.id, credentialId: 'c', publicKey: 'p', label: 'iPhone', createdAt: new Date(t.clock.now) })
      .returning();
    const withKey = await outcomeApp(key?.id);
    const res = await withKey.app.inject({ method: 'POST', url: '/ok', headers: { origin: ORIGIN } });
    expect(res.statusCode).toBe(200);
    expect(String(res.headers['set-cookie'])).toContain('Max-Age=7776000');
    expect((await t.db.select().from(sessions))[0]).toMatchObject({ kind: 'passkey', passkeyId: key?.id });
    expect((await auditRows(t.db, 'login.ok'))[0]).toMatchObject({ detail: { method: 'passkey' } });
    await app.close();
    await withKey.app.close();
  });

  it('a failure is audited as login.failed without a name', async () => {
    const { app } = await outcomeApp();
    const res = await app.inject({ method: 'POST', url: '/bad' });
    expect(res.statusCode).toBe(401);
    expect((await auditRows(t.db, 'login.failed'))[0]).toMatchObject({ actor: 'unknown', result: 'rejected', detail: {} });
    await app.close();
  });
});
