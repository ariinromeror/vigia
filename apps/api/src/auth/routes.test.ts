import { createHash } from 'node:crypto';
import { SessionInfo } from '@vigia/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { sessions } from '@vigia/db';
import { verifyPassword } from './password.ts';
import { auditRows } from '../../test/audit-rows.ts';
import { ORIGIN } from '../../test/app.ts';

vi.mock('./password.ts', async (importOriginal) => {
  const a = await importOriginal<typeof import('./password.ts')>();
  return { ...a, verifyPassword: vi.fn(a.verifyPassword) };
});

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

describe('POST /api/auth/login', () => {
  it('logs in and sets a hardened cookie', async () => {
    const res = await login(t);
    expect(res.statusCode).toBe(200);
    // The device cookie travels in the same reply and does carry a Max-Age: look at the session one.
    const raw = res.headers['set-cookie'];
    const cookie = (Array.isArray(raw) ? raw : [String(raw)]).find((c) => c.startsWith('__Host-')) ?? '';
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/');
    expect(cookie).not.toContain('Domain');
    expect(cookie).not.toContain('Max-Age');
    expect(SessionInfo.safeParse(res.json()).success).toBe(true);
  });

  it('stores only the sha256 of the token', async () => {
    const res = await login(t);
    const token = sessionCookie(res).split('=')[1] ?? '';
    const rows = await t.db.select().from(sessions);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.idHash).not.toBe(token);
    expect(rows[0]?.idHash).toBe(createHash('sha256').update(token).digest('hex'));
  });

  it('gives the same 401 body for password, code and user failures', async () => {
    const bodies = [
      await login(t, { password: 'wrong password!' }),
      await login(t, { totp: '000000' }),
      await login(t, { username: 'ghost' }),
    ];
    for (const res of bodies) {
      expect(res.statusCode).toBe(401);
      expect(res.json()).toStrictEqual({ error: 'invalid_credentials' });
    }
  });

  it('accepts a username with spaces and capitals', async () => {
    expect((await login(t, { username: ' ARIN ' })).statusCode).toBe(200);
  });

  it('rejects a 257-char password with 400 before hashing', async () => {
    vi.mocked(verifyPassword).mockClear();
    const res = await login(t, { password: 'x'.repeat(257) });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'bad_request' });
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it('refuses to reuse the same TOTP code', async () => {
    expect((await login(t)).statusCode).toBe(200);
    expect((await login(t)).statusCode).toBe(401);
  });
});

describe('GET /api/session', () => {
  it('returns the session with its csrf token', async () => {
    const res = await login(t);
    const info = res.json<{ csrfToken: string }>();
    t.clock.now += 1000;
    const me = await t.app.inject({
      method: 'GET',
      url: '/api/session',
      headers: { cookie: sessionCookie(res) },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json<{ csrfToken: string }>().csrfToken).toBe(info.csrfToken);
  });

  it('answers 401 without a cookie', async () => {
    const me = await t.app.inject({ method: 'GET', url: '/api/session' });
    expect(me.statusCode).toBe(401);
    expect(me.json()).toStrictEqual({ error: 'unauthorized' });
  });
});

describe('auth audit', () => {
  it('login success is audited', async () => {
    await login(t);
    const [row] = await auditRows(t.db, 'login.ok');
    expect(row).toMatchObject({ actor: 'arin', result: 'ok', device: 'otro' });
  });

  it('wrong code at login is audited as rejected', async () => {
    await login(t, { totp: '000000' });
    const [row] = await auditRows(t.db, 'login.failed');
    expect(row).toMatchObject({ actor: 'unknown', result: 'rejected', device: 'otro' });
    expect(JSON.stringify({ ...row, id: 0 })).not.toContain('000000');
    expect(JSON.stringify({ ...row, id: 0 })).not.toContain('correct horse');
  });

  it('logout is audited', async () => {
    const res = await login(t);
    const csrf = res.json<{ csrfToken: string }>().csrfToken;
    await t.app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie: sessionCookie(res), origin: ORIGIN, 'x-csrf-token': csrf },
    });
    const [row] = await auditRows(t.db, 'logout');
    expect(row).toMatchObject({ actor: 'arin', result: 'ok' });
  });
});
