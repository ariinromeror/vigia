import { alertOutbox, auditLog } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { codeAt } from '../../test/user.ts';
import { ProbeError } from './test-connection.ts';
import type { ConnectionProbe } from './test-connection.ts';

const KEY = 'gsk_TESTONLY_not_a_real_key_1234';
const dump = (rows: unknown): string =>
  JSON.stringify(rows, (_k, v: unknown) => (typeof v === 'bigint' ? String(v) : v));
let t: TestApp;
afterEach(async () => {
  await t.close();
});

async function start(probe?: ConnectionProbe) {
  t = await buildTestApp({}, probe ? { probe } : {});
  const res = await login(t);
  const cookie = sessionCookie(res);
  const csrf = res.json<{ csrfToken: string }>().csrfToken;
  /** Each call moves the clock one TOTP step so every code is fresh. */
  const call = (method: 'GET' | 'PUT' | 'DELETE' | 'POST', url: string, payload?: object, withCode = true) => {
    t.clock.now += 30_000;
    const body = withCode && payload ? { ...payload, code: codeAt(t.secret, t.clock.now) } : payload;
    return t.app.inject({
      method,
      url: `/api/settings/connections${url}`,
      headers: { origin: ORIGIN, cookie, 'x-csrf-token': csrf },
      ...(body ? { payload: body } : {}),
    });
  };
  return { call, cookie, csrf };
}

describe('connections API', () => {
  it('rejects a request without session', async () => {
    t = await buildTestApp();
    const res = await t.app.inject({ method: 'GET', url: '/api/settings/connections' });
    expect(res.statusCode).toBe(401);
  });

  it('connections responses never contain the key', async () => {
    const { call } = await start();
    const put = await call('PUT', '/groq', { key: KEY });
    const list = await call('GET', '');
    expect(put.statusCode).toBe(200);
    expect(list.json<unknown[]>()).toEqual([{ provider: 'groq', last4: '1234', updatedAt: expect.any(String) as string }]);
    for (const res of [put, list]) {
      expect(res.body).not.toContain(KEY);
      expect(res.body).not.toContain('v1:');
    }
  });

  it('audit rows never contain the key', async () => {
    const { call } = await start();
    await call('PUT', '/groq', { key: KEY });
    await call('DELETE', '/groq', {});
    const rows = await t.db.select().from(auditLog);
    expect(rows.map((r) => r.event).filter((e) => e !== 'login.ok')).toEqual(['connection.saved', 'connection.removed']);
    expect(dump(rows)).not.toContain('TESTONLY');
  });

  it('saving queues the existing action-done push alert', async () => {
    const { call } = await start();
    await call('PUT', '/groq', { key: KEY });
    const rows = await t.db.select().from(alertOutbox);
    expect(rows.filter((r) => r.ruleId === 'action-done')).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain('TESTONLY');
  });

  it('wrong code is rejected and counted', async () => {
    const { call } = await start();
    for (let i = 0; i < 5; i++) {
      const res = await call('PUT', '/groq', { key: KEY, code: '000000' }, false);
      expect(res.statusCode).toBe(401);
      expect(res.json()).toEqual({ error: 'CONNECTION_CODE_INVALID' });
    }
    const locked = await call('PUT', '/groq', { key: KEY });
    expect(locked.statusCode).toBe(423);
    expect(locked.json()).toEqual({ error: 'CONNECTION_CODE_LOCKED' });
    expect((await call('GET', '')).json()).toEqual([]);
    expect((await t.db.select().from(auditLog)).filter((r) => r.event === 'action.code-rejected')).toHaveLength(5);
  });

  it('a repeated code is refused as used', async () => {
    const { call } = await start();
    const code = codeAt(t.secret, t.clock.now + 30_000);
    expect((await call('PUT', '/groq', { key: KEY, code }, false)).statusCode).toBe(200);
    const again = await call('PUT', '/groq', { key: KEY, code }, false);
    expect(again.json()).toEqual({ error: 'CONNECTION_CODE_USED' });
  });

  it('a key with the wrong shape is refused before the code is spent', async () => {
    const { call } = await start();
    const res = await call('PUT', '/groq', { key: 'sk-ant-wrong-provider-shape-0000' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'CONNECTION_KEY_INVALID' });
  });

  it('delete of a missing connection is 404', async () => {
    const { call } = await start();
    expect((await call('DELETE', '/claude', {})).statusCode).toBe(404);
  });

  it('unknown provider is 400', async () => {
    const { call } = await start();
    expect((await call('PUT', '/openai', { key: KEY })).statusCode).toBe(400);
  });

  it('test button is ok when the provider accepts the key', async () => {
    const seen: string[] = [];
    const { call } = await start((provider, key) => {
      seen.push(`${provider}:${key}`);
      return Promise.resolve();
    });
    await call('PUT', '/groq', { key: KEY });
    const res = await call('POST', '/groq/test');
    expect(res.json()).toEqual({ ok: true });
    expect(seen).toEqual([`groq:${KEY}`]);
  });

  it('test button reports provider error without leaking the key', async () => {
    const { call } = await start(() => Promise.reject(new ProbeError('rejected', `401 for key ${KEY}`)));
    await call('PUT', '/groq', { key: KEY });
    const res = await call('POST', '/groq/test');
    expect(res.statusCode).toBe(502);
    expect(res.json()).toEqual({ error: 'CONNECTION_TEST_FAILED', reason: 'rejected' });
    expect(res.body).not.toContain('TESTONLY');
    const rows = await t.db.select().from(auditLog);
    expect(rows.at(-1)).toMatchObject({ event: 'connection.test', result: 'failed' });
    expect(dump(rows)).not.toContain('TESTONLY');
  });

  it('test button without a saved key is 404', async () => {
    const { call } = await start(() => Promise.resolve());
    expect((await call('POST', '/claude/test')).statusCode).toBe(404);
  });
});
