import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { LightMyRequestResponse } from 'fastify';
import { ORIGIN, buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

async function session(): Promise<{ cookie: string; csrf: string }> {
  const res = await login(t);
  return { cookie: sessionCookie(res), csrf: res.json<{ csrfToken: string }>().csrfToken };
}

function post(
  app: string,
  payload: unknown,
  s?: { cookie: string; csrf: string },
  csrf = s?.csrf,
): Promise<LightMyRequestResponse> {
  return t.app.inject({
    method: 'POST',
    url: `/api/apps/${app}/actions`,
    headers: {
      origin: ORIGIN,
      ...(s ? { cookie: s.cookie } : {}),
      ...(csrf ? { 'x-csrf-token': csrf } : {}),
    },
    payload: payload as object,
  });
}

const body = { action: 'restart', code: '123456' };

describe('POST /api/apps/:name/actions', () => {
  it('no session is 401', async () => {
    const res = await post('test-app', body);
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'AUTH_REQUIRED' });
  });

  it('missing csrf is 403', async () => {
    const s = await session();
    expect((await post('test-app', body, s, '')).statusCode).toBe(403);
  });

  it('bad body is 400', async () => {
    const s = await session();
    for (const payload of [{ action: 'restart' }, { action: 'restart', code: '12' }, { action: 'delete', code: '123456' }]) {
      const res = await post('test-app', payload, s);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ error: 'ACTION_BAD_REQUEST' });
    }
  });

  it('a wrong code answers with its own name', async () => {
    const s = await session();
    const res = await post('test-app', { action: 'restart', code: '000000' }, s);
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'ACTION_CODE_INVALID' });
  });

  it('a protected app is 403 ACTION_NOT_ALLOWED', async () => {
    const s = await session();
    const res = await post('vigia-db', body, s);
    expect(res.statusCode).toBe(403);
    expect(res.json()).toEqual({ error: 'ACTION_NOT_ALLOWED' });
  });

  it('seventh action in a minute is 429', async () => {
    const s = await session();
    for (let i = 0; i < 6; i += 1) expect((await post('vigia-db', body, s)).statusCode).toBe(403);
    const res = await post('vigia-db', body, s);
    expect(res.statusCode).toBe(429);
    expect(res.json<{ error: string }>().error).toBe('ACTION_RATE_LIMITED');
  });
});
