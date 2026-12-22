import { auditLog, repairerKeys } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildTestApp, login, sessionCookie } from '../../../test/app.ts';
import type { TestApp } from '../../../test/app.ts';
import { codeAt } from '../../../test/user.ts';
import { REPAIRER_KEY_RE } from './key-format.ts';

let t: TestApp;
const dump = (rows: unknown): string =>
  JSON.stringify(rows, (_k, v: unknown) => (typeof v === 'bigint' ? String(v) : v));
const logged: string[] = [];
afterEach(async () => {
  logged.length = 0;
  await t.close();
});

async function start() {
  t = await buildTestApp({}, { logStream: { write: (line: string) => void logged.push(line) } });
  const res = await login(t);
  const cookie = sessionCookie(res);
  const csrf = res.json<{ csrfToken: string }>().csrfToken;
  /** Each call moves the clock one TOTP step, so every code is fresh. */
  const call = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object, withCode = false) => {
    t.clock.now += 30_000;
    const body = withCode ? { ...payload, code: codeAt(t.secret, t.clock.now) } : payload;
    return t.app.inject({
      method,
      url: `/api/settings/repairer-keys${url}`,
      headers: { origin: ORIGIN, cookie, 'x-csrf-token': csrf },
      ...(body ? { payload: body } : {}),
    });
  };
  return { call };
}

describe('repairer key settings API', () => {
  it('needs a session for the three routes', async () => {
    t = await buildTestApp();
    const id = '00000000-0000-4000-8000-000000000000';
    for (const [method, url] of [['GET', ''], ['POST', ''], ['DELETE', `/${id}`]] as const) {
      const res = await t.app.inject({
        method,
        url: `/api/settings/repairer-keys${url}`,
        headers: { origin: ORIGIN },
        ...(method === 'POST' ? { payload: { code: '123456' } } : {}),
      });
      expect(res.statusCode).toBe(401);
    }
  });

  it('does not create a key without a code, or with a wrong one', async () => {
    const { call } = await start();
    expect((await call('POST', '', {})).statusCode).toBe(400);
    const wrong = await call('POST', '', { code: '000000' });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json()).toEqual({ error: 'ACTION_CODE_INVALID' });
    expect(await t.db.select().from(repairerKeys)).toHaveLength(0);
  });

  it('locks after five wrong codes, like the actions do', async () => {
    const { call } = await start();
    for (let i = 0; i < 5; i++) await call('POST', '', { code: '000000' });
    const locked = await call('POST', '', {}, true);
    expect(locked.statusCode).toBe(423);
    expect(locked.json()).toEqual({ error: 'ACTION_CODE_LOCKED' });
  });

  it('with a code the key comes out once, uncached, and the list only has the prefix', async () => {
    const { call } = await start();
    const made = await call('POST', '', {}, true);
    expect(made.statusCode).toBe(201);
    expect(made.headers['cache-control']).toContain('no-store');
    const body = made.json<{ id: string; key: string; prefix: string }>();
    expect(body.key).toMatch(REPAIRER_KEY_RE);
    const list = await call('GET', '');
    expect(list.statusCode).toBe(200);
    expect(list.body).not.toContain(body.key);
    expect(list.json<{ items: { prefix: string }[] }>().items).toEqual([
      expect.objectContaining({ prefix: body.prefix, revokedAt: null }),
    ]);
  });

  it('the key is not in the logs nor in the audit log', async () => {
    const { call } = await start();
    const made = await call('POST', '', {}, true);
    const { key } = made.json<{ key: string }>();
    await call('GET', '');
    const rows = dump(await t.db.select().from(auditLog));
    expect(rows).not.toContain(key);
    expect(rows).not.toContain(key.slice(4));
    expect(rows).toContain('repairer.key-created');
    expect(logged.length).toBeGreaterThan(0);
    expect(logged.join('')).not.toContain(key.slice(4));
  });

  it('revoking needs no code, answers 204 and is audited with the prefix', async () => {
    const { call } = await start();
    const { id, prefix } = (await call('POST', '', {}, true)).json<{ id: string; prefix: string }>();
    const res = await call('DELETE', `/${id}`);
    expect(res.statusCode).toBe(204);
    const events = (await t.db.select().from(auditLog)).map((r) => r.event);
    expect(events).toContain('repairer.key-revoked');
    expect(dump(await t.db.select().from(auditLog))).toContain(prefix);
    expect((await call('DELETE', `/${id}`)).statusCode).toBe(404);
  });

  it('refuses a bad id', async () => {
    const { call } = await start();
    expect((await call('DELETE', '/not-an-id')).statusCode).toBe(400);
  });
});
