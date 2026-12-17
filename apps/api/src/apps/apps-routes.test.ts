import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { startFakeGatekeeper } from '../gatekeeper-client/fake-gatekeeper.ts';
import type { FakeGatekeeper } from '../gatekeeper-client/fake-gatekeeper.ts';
import { buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validApps } from '../../test/ingest.ts';

const web: AppInfo = {
  name: 'web',
  image: 'nginx:1',
  state: 'running',
  health: 'healthy',
  manageable: true,
  restartCount: 0,
  startedAt: '2026-12-11T09:00:00.000Z',
  cpuPct: 1.5,
  memBytes: 1024,
  card: DEFAULT_APP_CARD,
};

function refusal(status: number, code: string): [number, unknown] {
  return [status, { ok: false, error: { code, message: 'm' } }];
}

describe('apps routes', () => {
  let t: TestApp;
  let gatekeeper: FakeGatekeeper;
  let cookie: string;

  beforeEach(async () => {
    gatekeeper = await startFakeGatekeeper((_req, res, body) => {
      const { name } = JSON.parse(body) as { name: string };
      const [status, payload] =
        name === 'web'
          ? [200, { ok: true, data: web }]
          : name === 'ghost'
            ? refusal(404, 'GK_APP_NOT_FOUND')
            : name === 'locked'
              ? refusal(403, 'GK_NOT_MANAGEABLE')
              : [200, { ok: true, data: { nope: 1 } }];
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(payload));
    });
    t = await buildTestApp({
      VIGIA_GATEKEEPER_URL: gatekeeper.url,
      VIGIA_GATEKEEPER_SECRET: gatekeeper.secret.toString('base64'),
    });
    cookie = sessionCookie(await login(t));
  });
  afterEach(async () => {
    await t.close();
    await gatekeeper.close();
  });

  const get = (url: string, withSession = true) =>
    t.app.inject({ method: 'GET', url, headers: withSession ? { cookie } : {} });

  it('answers 401 AUTH_REQUIRED without a session', async () => {
    for (const url of ['/api/apps', '/api/apps/web']) {
      const res = await get(url, false);
      expect(res.statusCode).toBe(401);
      expect(res.json()).toStrictEqual({ error: 'AUTH_REQUIRED' });
    }
  });

  it('answers 503 NO_DATA on the list before the gatekeeper has reported', async () => {
    const res = await get('/api/apps');
    expect(res.statusCode).toBe(503);
    expect(res.json()).toStrictEqual({ error: 'NO_DATA' });
  });

  it('returns the latest apps snapshot with its receivedAt as ISO', async () => {
    await signedPost(t, '/api/internal/ingest/apps', validApps);
    const res = await get('/api/apps');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toStrictEqual({ snapshot: validApps, receivedAt: new Date(t.clock.now).toISOString() });
  });

  it('returns the AppInfo of one app', async () => {
    const res = await get('/api/apps/web');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toStrictEqual(web);
  });

  it('answers 400 BAD_APP_NAME for a name that is not valid', async () => {
    const res = await get('/api/apps/bad%20name');
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'BAD_APP_NAME' });
  });

  it('maps gatekeeper refusals to APP_NOT_FOUND and APP_NOT_MANAGEABLE', async () => {
    const missing = await get('/api/apps/ghost');
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toStrictEqual({ error: 'APP_NOT_FOUND' });
    const locked = await get('/api/apps/locked');
    expect(locked.statusCode).toBe(403);
    expect(locked.json()).toStrictEqual({ error: 'APP_NOT_MANAGEABLE' });
  });

  it('answers 503 GATEKEEPER_UNAVAILABLE when the answer is not an AppInfo', async () => {
    const res = await get('/api/apps/odd');
    expect(res.statusCode).toBe(503);
    expect(res.json()).toStrictEqual({ error: 'GATEKEEPER_UNAVAILABLE' });
  });

  it('answers 503 GATEKEEPER_UNAVAILABLE when the gatekeeper is down', async () => {
    await gatekeeper.close();
    const res = await get('/api/apps/web');
    expect(res.statusCode).toBe(503);
    expect(res.json()).toStrictEqual({ error: 'GATEKEEPER_UNAVAILABLE' });
  });
});
