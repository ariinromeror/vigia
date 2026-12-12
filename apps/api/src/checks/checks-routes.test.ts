import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, login, ORIGIN, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { auditRows } from '../../test/audit-rows.ts';

describe('checks routes', () => {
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

  const send = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: unknown, headers?: Record<string, string>) =>
    t.app.inject({
      method,
      url,
      headers: headers ?? { cookie, origin: ORIGIN, 'x-csrf-token': csrf },
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
  const create = async (body: object = { name: 'Web', url: 'https://example.com', kind: 'container' }) =>
    (await send('POST', '/api/checks', body)).json<{ id: string }>();

  it('render interval below 600 s is 400', async () => {
    const res = await send('POST', '/api/checks', { name: 'R', url: 'https://r.example.com', kind: 'render', intervalS: 300 });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'CHECK_INVALID' });
  });

  it('ftp url is 400', async () => {
    const res = await send('POST', '/api/checks', { name: 'F', url: 'ftp://example.com', kind: 'container' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'CHECK_INVALID' });
  });

  it('requires csrf', async () => {
    const res = await send('POST', '/api/checks', { name: 'W', url: 'https://example.com', kind: 'container' }, { cookie, origin: ORIGIN });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toStrictEqual({ error: 'csrf' });
  });

  it('answers 401 without a session', async () => {
    const res = await send('GET', '/api/checks', undefined, {});
    expect(res.statusCode).toBe(401);
    expect(res.json()).toStrictEqual({ error: 'AUTH_REQUIRED' });
  });

  it('creates and lists a check with defaults', async () => {
    const created = await send('POST', '/api/checks', { name: 'Web', url: 'https://example.com', kind: 'container' });
    expect(created.statusCode).toBe(201);
    const check = created.json<{ id: string }>();
    expect(created.json()).toMatchObject({ name: 'Web', kind: 'container', intervalS: 60, timeoutS: 10, enabled: true, appName: null });
    const list = await send('GET', '/api/checks');
    expect(list.statusCode).toBe(200);
    expect(list.json<{ id: string }[]>().map((c) => c.id)).toStrictEqual([check.id]);
  });

  it('patches a check and validates by its stored kind', async () => {
    const { id } = await create({ name: 'R', url: 'https://r.example.com', kind: 'render' });
    const ok = await send('PATCH', `/api/checks/${id}`, { name: 'R2', enabled: false, intervalS: 900 });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ id, name: 'R2', enabled: false, intervalS: 900 });
    const bad = await send('PATCH', `/api/checks/${id}`, { intervalS: 60 });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toStrictEqual({ error: 'CHECK_INVALID' });
  });

  it('deletes a check', async () => {
    const { id } = await create();
    expect((await send('DELETE', `/api/checks/${id}`)).statusCode).toBe(204);
    expect((await send('GET', '/api/checks')).json()).toStrictEqual([]);
  });

  it('answers 404 CHECK_NOT_FOUND for unknown or malformed ids', async () => {
    for (const id of ['00000000-0000-4000-8000-000000000000', 'nope']) {
      for (const method of ['PATCH', 'DELETE'] as const) {
        const res = await send(method, `/api/checks/${id}`, method === 'PATCH' ? { name: 'x' } : undefined);
        expect(res.statusCode).toBe(404);
        expect(res.json()).toStrictEqual({ error: 'CHECK_NOT_FOUND' });
      }
    }
  });

  it('check delete is audited', async () => {
    const { id } = await create();
    await send('PATCH', `/api/checks/${id}`, { name: 'Renamed' });
    await send('DELETE', `/api/checks/${id}`);
    expect((await auditRows(t.db, 'check.created'))[0]?.detail).toStrictEqual({ title: 'Web' });
    expect((await auditRows(t.db, 'check.changed'))[0]?.detail).toStrictEqual({ title: 'Renamed' });
    expect((await auditRows(t.db, 'check.deleted'))[0]).toMatchObject({ actor: 'arin', detail: { title: 'Renamed' } });
  });
});
