import { alertOutbox, passkeys, sessions, users } from '@vigia/db';
import { SessionInfo } from '@vigia/shared';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { auditRows } from '../../../test/audit-rows.ts';
import { startPasskeyApp } from '../../../test/passkey-kit.ts';
import type { PasskeyApp } from '../../../test/passkey-kit.ts';
import { DEVICE_COOKIE } from '../panel-devices.ts';

let k: PasskeyApp;
afterEach(async () => {
  await k.t.close();
});

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
const newDeviceAlerts = async () => (await k.t.db.select().from(alertOutbox)).filter((r) => r.ruleId === 'new-device');

describe('GET /api/auth/methods', () => {
  it('says there is no key until one is added, with no session at all', async () => {
    k = await startPasskeyApp();
    const none = await k.t.app.inject({ method: 'GET', url: '/api/auth/methods' });
    expect(none.json()).toEqual({ passkey: false });
    await k.addKey();
    const some = await k.t.app.inject({ method: 'GET', url: '/api/auth/methods' });
    expect(some.statusCode).toBe(200);
    expect(some.json()).toEqual({ passkey: true });
  });
});

describe('POST /api/auth/passkey/options', () => {
  it('asks for the person to be checked and names no keys', async () => {
    k = await startPasskeyApp();
    await k.addKey();
    const res = await k.keyOptions();
    expect(res.statusCode).toBe(200);
    const body = res.json<Record<string, unknown>>();
    expect(body['rpId']).toBe('panel.example.test');
    expect(body['userVerification']).toBe('required');
    expect(body['allowCredentials'] ?? []).toEqual([]);
  });
});

describe('signing in with a key', () => {
  it('lets in: a session of kind passkey that holds its key, with a 90 day cookie', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const [key] = await k.t.db.select().from(passkeys);
    const res = await k.keyLogin(soft);
    expect(res.statusCode).toBe(200);
    expect(SessionInfo.safeParse(res.json()).success).toBe(true);
    const cookies = res.headers['set-cookie'];
    const session = (Array.isArray(cookies) ? cookies : [String(cookies)]).find((c) => c.startsWith('__Host-')) ?? '';
    expect(session).toContain('Max-Age=7776000');
    const rows = await k.t.db.select().from(sessions).where(eq(sessions.kind, 'passkey'));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.passkeyId).toBe(key?.id);
  });

  it('saves the counter and the time of use', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    k.t.clock.now += 60_000;
    await k.keyLogin(soft);
    const [key] = await k.t.db.select().from(passkeys);
    expect(key?.counter).toBe(1);
    expect(key?.lastUsedAt?.getTime()).toBe(k.t.clock.now);
  });

  it('audits login.ok with method passkey', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    await k.keyLogin(soft);
    const lines = await auditRows(k.t.db, 'login.ok');
    expect(lines.at(-1)).toMatchObject({ actor: 'arin', result: 'ok', detail: { method: 'passkey' } });
  });

  it('rings new-device on the first use of a browser and only once', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const before = (await newDeviceAlerts()).length;
    const first = await k.keyLogin(soft, undefined, { 'user-agent': IPHONE });
    expect((await newDeviceAlerts()).length).toBe(before + 1);
    const device = first.cookies.find((c) => c.name === DEVICE_COOKIE)?.value ?? '';
    expect(device).not.toBe('');
    await k.keyLogin(soft, undefined, { 'user-agent': IPHONE, cookie: `${DEVICE_COOKIE}=${device}` });
    expect((await newDeviceAlerts()).length).toBe(before + 1);
  });

  it('with the password locked, the key still lets in and the lock stays', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const until = new Date(k.t.clock.now + 600_000);
    await k.t.db.update(users).set({ failedLogins: 4, lockedUntil: until });
    const res = await k.keyLogin(soft);
    expect(res.statusCode).toBe(200);
    const [user] = await k.t.db.select().from(users);
    expect(user).toMatchObject({ failedLogins: 4, lockedUntil: until });
  });
});

describe('the code still rules with a key session', () => {
  it('a wrong code is refused on actions, noise rules and adding keys', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const res = await k.keyLogin(soft);
    const cookies = res.headers['set-cookie'];
    const cookie = (Array.isArray(cookies) ? cookies : [String(cookies)]).find((c) => c.startsWith('__Host-'))?.split(';')[0] ?? '';
    const headers = k.asSession({ cookie, csrf: res.json<{ csrfToken: string }>().csrfToken });
    const action = await k.call('POST', '/api/apps/web/actions', { action: 'restart', code: '000000' }, headers);
    expect(action.json()).toEqual({ error: 'ACTION_CODE_INVALID' });
    const noise = await k.call('POST', '/api/noise-rules/approve', { ids: [crypto.randomUUID()], code: '000000' }, headers);
    expect(noise.json()).toEqual({ error: 'NOISE_CODE_INVALID' });
    const add = await k.optionsFor(headers, '000000');
    expect(add.json()).toEqual({ error: 'SECURITY_CODE_INVALID' });
  });
});
