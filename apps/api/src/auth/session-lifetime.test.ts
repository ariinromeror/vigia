import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { passkeys, servers, sessions, users } from '@vigia/db';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { peekSession } from './peek-session.ts';
import {
  IDLE_MS,
  MAX_MS,
  PASSKEY_IDLE_MS,
  expiryFrom,
  isSessionAlive,
  sessionKind,
} from './session-lifetime.ts';
import { createSession } from './sessions.ts';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

describe('sessionKind', () => {
  it('a row marked passkey that still has its key is a passkey session', () => {
    expect(sessionKind({ kind: 'passkey', passkeyId: 'k' })).toBe('passkey');
  });

  it('a row marked passkey without its key follows the password rules', () => {
    expect(sessionKind({ kind: 'passkey', passkeyId: null })).toBe('password');
  });

  it('anything else is a password session', () => {
    expect(sessionKind({ kind: 'password', passkeyId: null })).toBe('password');
    expect(sessionKind({ kind: 'password', passkeyId: 'k' })).toBe('password');
    expect(sessionKind({ kind: 'whatever', passkeyId: 'k' })).toBe('password');
  });
});

describe('expiryFrom', () => {
  it('password: 12 hours; passkey: 90 days', () => {
    expect(expiryFrom('password', 1000).getTime()).toBe(1000 + MAX_MS);
    expect(expiryFrom('passkey', 1000).getTime()).toBe(1000 + PASSKEY_IDLE_MS);
  });
});

describe('isSessionAlive', () => {
  const start = 1_000_000;
  const seen = new Date(start);
  it('password: dead at 30 minutes idle, alive just before', () => {
    const row = { kind: 'password', lastSeenAt: seen, expiresAt: expiryFrom('password', start) } as const;
    expect(isSessionAlive(row, start + IDLE_MS - 1)).toBe(true);
    expect(isSessionAlive(row, start + IDLE_MS)).toBe(false);
  });

  it('passkey: alive at 89 days, dead at 90', () => {
    const row = { kind: 'passkey', lastSeenAt: seen, expiresAt: expiryFrom('passkey', start) } as const;
    expect(isSessionAlive(row, start + 89 * DAY)).toBe(true);
    expect(isSessionAlive(row, start + 90 * DAY)).toBe(false);
  });
});

describe('session lifetime with a passkey', () => {
  let t: TestApp;
  let userId: string;
  let passkeyId: string;

  beforeEach(async () => {
    t = await buildTestApp();
    const [user] = await t.db.select().from(users);
    const [server] = await t.db.select().from(servers);
    if (!user || !server) throw new Error('test: seed missing');
    userId = user.id;
    const [key] = await t.db
      .insert(passkeys)
      .values({
        serverId: server.id,
        userId,
        credentialId: 'cred',
        publicKey: 'pk',
        label: 'iPhone',
        createdAt: new Date(t.clock.now),
      })
      .returning();
    if (!key) throw new Error('test: key missing');
    passkeyId = key.id;
  });
  afterEach(async () => {
    await t.close();
  });

  const open = (withKey: boolean) =>
    createSession(t.db, userId, t.clock.now, {
      ip: '127.0.0.1',
      userAgent: null,
      ...(withKey ? { passkeyId } : {}),
    });
  const me = (token: string) =>
    t.app.inject({
      method: 'GET',
      url: '/api/session',
      headers: { cookie: `${t.config.sessionCookieName}=${token}` },
    });

  it('is stored as a passkey session that expires in 90 days', async () => {
    const { expiresAt } = await open(true);
    const [row] = await t.db.select().from(sessions);
    expect(row).toMatchObject({ kind: 'passkey', passkeyId });
    expect(expiresAt.getTime()).toBe(t.clock.now + 90 * DAY);
  });

  it('is alive at 89 days and dead at 90', async () => {
    const { token } = await open(true);
    t.clock.now += 89 * DAY;
    expect((await me(token)).statusCode).toBe(200);
    t.clock.now += 90 * DAY;
    expect((await me(token)).statusCode).toBe(401);
  });

  it('is still alive after a year when used every 60 days', async () => {
    const { token } = await open(true);
    for (let i = 0; i < 7; i += 1) {
      t.clock.now += 60 * DAY;
      expect((await me(token)).statusCode).toBe(200);
    }
    const [row] = await t.db.select().from(sessions);
    expect(t.clock.now - (row?.createdAt.getTime() ?? t.clock.now)).toBeGreaterThan(365 * DAY);
  });

  it('the passkey cookie lasts 90 days and is renewed', async () => {
    const { token } = await open(true);
    const res = await me(token);
    const raw = res.headers['set-cookie'];
    const cookie = String(Array.isArray(raw) ? raw[0] : raw);
    expect(cookie).toContain(`${t.config.sessionCookieName}=${token}`);
    expect(cookie).toContain('Max-Age=7776000');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Strict');
  });

  it('a password session does not get a renewed cookie', async () => {
    const { token } = await open(false);
    const res = await me(token);
    expect(res.statusCode).toBe(200);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('a row marked passkey without its key keeps the password rules', async () => {
    const { token } = await open(true);
    await t.db.update(sessions).set({ passkeyId: null });
    t.clock.now += 31 * MIN;
    expect((await me(token)).statusCode).toBe(401);
  });

  it('the live connection does not lengthen a passkey session', async () => {
    const { token } = await open(true);
    const [before] = await t.db.select().from(sessions);
    expect(await peekSession(t.db, token, t.clock.now + 10 * DAY)).not.toBeNull();
    const [after] = await t.db.select().from(sessions);
    expect(after?.lastSeenAt).toEqual(before?.lastSeenAt);
    expect(after?.expiresAt).toEqual(before?.expiresAt);
  });
});
