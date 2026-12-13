import { auditLog, sessions, users } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { addUserSession, buildSetupApp, cookieNamed } from '../../test/setup-app.ts';
import type { SetupApp } from '../../test/setup-app.ts';
import { TEST_PASSWORD, codeAt } from '../../test/user.ts';
import { verifyPassword } from '../auth/password.ts';
import { readSetupState } from './setup-store.ts';

let t: SetupApp;
afterEach(async () => {
  await t.close();
});

async function unlocked(): Promise<string> {
  const res = await t.call('POST', '/api/setup/unlock', { payload: { code: await t.issueCode() } });
  return cookieNamed(res, 'vigia_setup');
}

const postUser = (cookie: string, payload: object = { username: ' Arin ', password: TEST_PASSWORD }) =>
  t.call('POST', '/api/setup/user', { cookies: [cookie], payload });

async function secretOf(cookie: string): Promise<string> {
  const res = await t.call('GET', '/api/setup/totp', { cookies: [cookie] });
  return res.json<{ secret: string }>().secret;
}

describe('POST /api/setup/user', () => {
  it('user step without setup session returns SETUP_LOCKED', async () => {
    t = await buildSetupApp();
    const res = await t.call('POST', '/api/setup/user', { payload: { username: 'arin', password: TEST_PASSWORD } });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'SETUP_LOCKED' });
  });

  it('user step after the user exists returns SETUP_ALREADY_DONE', async () => {
    t = await buildSetupApp();
    await addUserSession(t);
    const res = await t.call('POST', '/api/setup/user', { payload: { username: 'bob', password: TEST_PASSWORD } });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'SETUP_ALREADY_DONE' });
  });

  it('keeps the user aside with a hashed password and an encrypted secret', async () => {
    t = await buildSetupApp();
    const res = await postUser(await unlocked());
    expect(res.statusCode).toBe(200);
    const pending = (await readSetupState(t.db, t.serverId))?.pendingUser;
    expect(pending?.username).toBe('arin');
    expect(await verifyPassword(pending?.passwordHash ?? '', TEST_PASSWORD)).toBe(true);
    expect(pending?.totpSecretEnc.startsWith('v1:')).toBe(true);
    expect(await t.db.select().from(users)).toHaveLength(0);
    expect(res.body).not.toContain(TEST_PASSWORD);
  });

  it('rejects a short password and a bad user name', async () => {
    t = await buildSetupApp();
    const cookie = await unlocked();
    expect((await postUser(cookie, { username: 'arin', password: 'short' })).statusCode).toBe(400);
    expect((await postUser(cookie, { username: 'a b c', password: TEST_PASSWORD })).statusCode).toBe(400);
  });
});

describe('GET /api/setup/totp', () => {
  it('returns 409 before the user step', async () => {
    t = await buildSetupApp();
    const res = await t.call('GET', '/api/setup/totp', { cookies: [await unlocked()] });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'SETUP_USER_MISSING' });
  });

  it('returns a qr svg and the secret', async () => {
    t = await buildSetupApp();
    const cookie = await unlocked();
    await postUser(cookie);
    const res = await t.call('GET', '/api/setup/totp', { cookies: [cookie] });
    const body = res.json<{ qrSvg: string; secret: string }>();
    expect(body.qrSvg).toContain('<svg');
    expect(body.secret).toMatch(/^[A-Z2-7]+$/);
  });
});

describe('POST /api/setup/totp', () => {
  it('totp step creates the user and a normal session', async () => {
    t = await buildSetupApp();
    const cookie = await unlocked();
    await postUser(cookie);
    const secret = await secretOf(cookie);
    const res = await t.call('POST', '/api/setup/totp', {
      cookies: [cookie],
      payload: { code: codeAt(secret, t.clock.now) },
    });
    expect(res.statusCode).toBe(200);
    const info = res.json<{ username: string; csrfToken: string; expiresAt: string }>();
    expect(info.username).toBe('arin');
    expect(info.csrfToken.length).toBeGreaterThan(10);
    const normal = cookieNamed(res, t.config.sessionCookieName);
    expect(await t.db.select().from(users)).toHaveLength(1);
    expect(await t.db.select().from(sessions)).toHaveLength(1);
    const session = await t.call('GET', '/api/session', { cookies: [normal] });
    expect(session.statusCode).toBe(200);
    const row = await readSetupState(t.db, t.serverId);
    expect(row?.pendingUser).toBeNull();
    expect(row?.sessionHash).toBeNull();
    expect(row?.userCreatedAt).not.toBeNull();
    expect((await t.call('GET', '/api/setup/state')).json()).toEqual({ phase: 'finishing' });
    expect((await t.db.select().from(auditLog)).map((r) => r.event)).toEqual(['login.ok']);
    // the wizard session is gone
    const again = await t.call('POST', '/api/setup/user', { cookies: [cookie], payload: { username: 'x1x', password: TEST_PASSWORD } });
    expect(again.statusCode).toBe(409);
  });

  it('a wrong code returns SETUP_TOTP_INVALID and creates nothing', async () => {
    t = await buildSetupApp();
    const cookie = await unlocked();
    await postUser(cookie);
    const secret = await secretOf(cookie);
    const wrong = codeAt(secret, t.clock.now) === '000000' ? '111111' : '000000';
    const res = await t.call('POST', '/api/setup/totp', { cookies: [cookie], payload: { code: wrong } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'SETUP_TOTP_INVALID' });
    expect(await t.db.select().from(users)).toHaveLength(0);
  });

  it('drops the pending user after 5 wrong codes', async () => {
    t = await buildSetupApp();
    const cookie = await unlocked();
    await postUser(cookie);
    const secret = await secretOf(cookie);
    const wrong = codeAt(secret, t.clock.now) === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const res = await t.call('POST', '/api/setup/totp', { cookies: [cookie], payload: { code: wrong } });
      expect(res.json()).toEqual({ error: 'SETUP_TOTP_INVALID' });
    }
    expect((await readSetupState(t.db, t.serverId))?.pendingUser).toBeNull();
    const after = await t.call('GET', '/api/setup/totp', { cookies: [cookie] });
    expect(after.statusCode).toBe(409);
  });

  it('needs the wizard session and a pending user', async () => {
    t = await buildSetupApp();
    const none = await t.call('POST', '/api/setup/totp', { payload: { code: '123456' } });
    expect(none.json()).toEqual({ error: 'SETUP_LOCKED' });
    const cookie = await unlocked();
    const noUser = await t.call('POST', '/api/setup/totp', { cookies: [cookie], payload: { code: '123456' } });
    expect(noUser.statusCode).toBe(409);
    const badBody = await t.call('POST', '/api/setup/totp', { cookies: [cookie], payload: { code: 'abc' } });
    expect(badBody.statusCode).toBe(400);
  });
});
