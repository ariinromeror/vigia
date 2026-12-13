import { auditLog, getSetting, servers } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { codeAt } from '../../test/user.ts';

const URL_ = 'https://hc.example/ping/very-secret-token';
let t: TestApp;
async function serverId(): Promise<string> {
  const [server] = await t.db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return server.id;
}
afterEach(async () => {
  await t.close();
});

async function start() {
  t = await buildTestApp();
  const res = await login(t);
  const cookie = sessionCookie(res);
  const csrf = res.json<{ csrfToken: string }>().csrfToken;
  const call = (method: 'GET' | 'PUT' | 'DELETE', payload?: object, withCode = true) => {
    t.clock.now += 30_000;
    const body = withCode && payload ? { ...payload, code: codeAt(t.secret, t.clock.now) } : payload;
    return t.app.inject({
      method,
      url: '/api/settings/heartbeat',
      headers: { origin: ORIGIN, cookie, 'x-csrf-token': csrf },
      ...(body ? { payload: body } : {}),
    });
  };
  return { call };
}

describe('heartbeat url API', () => {
  it('rejects a request without session', async () => {
    t = await buildTestApp();
    const res = await t.app.inject({ method: 'GET', url: '/api/settings/heartbeat' });
    expect(res.statusCode).toBe(401);
  });

  it('heartbeat url must be https', async () => {
    const { call } = await start();
    for (const url of ['http://hc.example/x', 'not a url', `https://hc.example/${'a'.repeat(2100)}`]) {
      const res = await call('PUT', { url });
      expect(res.statusCode).toBe(400);
      expect(res.json<{ error: string }>().error).toBe('HEARTBEAT_URL_INVALID');
    }
  });

  it('put needs a fresh code', async () => {
    const { call } = await start();
    const res = await call('PUT', { url: URL_, code: '000000' }, false);
    expect(res.statusCode).toBe(401);
    expect(res.json<{ error: string }>().error).toBe('CONNECTION_CODE_INVALID');
    expect(await getSetting(t.db, await serverId(), 'heartbeat-url')).toBeUndefined();
  });

  it('get returns only the host', async () => {
    const { call } = await start();
    expect((await call('GET')).json()).toEqual({ set: false, host: null });
    expect((await call('PUT', { url: URL_ })).statusCode).toBe(200);
    const res = await call('GET');
    expect(res.json()).toEqual({ set: true, host: 'hc.example' });
    expect(res.body).not.toContain('secret');
    const stored = await getSetting(t.db, await serverId(), 'heartbeat-url');
    expect(String(stored)).not.toContain('hc.example');
  });

  it('audit never contains the url', async () => {
    const { call } = await start();
    await call('PUT', { url: URL_ });
    await call('DELETE', {});
    const rows = (await t.db.select().from(auditLog)).filter((r) => r.event !== 'login.ok');
    expect(rows.map((r) => r.event)).toEqual(['heartbeat.saved', 'heartbeat.removed']);
    expect(JSON.stringify(rows, (_k, v: unknown) => (typeof v === 'bigint' ? String(v) : v))).not.toContain('secret');
    expect(rows.every((r) => r.target === 'heartbeat')).toBe(true);
  });

  it('delete removes it', async () => {
    const { call } = await start();
    const missing = await call('DELETE', {});
    expect(missing.statusCode).toBe(404);
    expect(missing.json<{ error: string }>().error).toBe('HEARTBEAT_NOT_FOUND');
    await call('PUT', { url: URL_ });
    expect((await call('DELETE', {})).statusCode).toBe(200);
    expect(await getSetting(t.db, await serverId(), 'heartbeat-url')).toBeUndefined();
    expect((await call('GET')).json()).toEqual({ set: false, host: null });
  });
});
