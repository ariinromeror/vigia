import { afterEach, beforeEach, expect, it } from 'vitest';
import { buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validHost } from '../../test/ingest.ts';

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

async function getStatus(withSession: boolean) {
  const headers = withSession ? { cookie: sessionCookie(await login(t)) } : {};
  return t.app.inject({ method: 'GET', url: '/api/host/status', headers });
}

it('answers 401 AUTH_REQUIRED without a session', async () => {
  const res = await getStatus(false);
  expect(res.statusCode).toBe(401);
  expect(res.json()).toStrictEqual({ error: 'AUTH_REQUIRED' });
});

it('answers 503 NO_DATA before the gatekeeper has reported', async () => {
  const res = await getStatus(true);
  expect(res.statusCode).toBe(503);
  expect(res.json()).toStrictEqual({ error: 'NO_DATA' });
});

it('returns the latest host status with its receivedAt as ISO', async () => {
  await signedPost(t, '/api/internal/ingest/host', validHost);
  const res = await getStatus(true);
  expect(res.statusCode).toBe(200);
  expect(res.json()).toStrictEqual({
    status: validHost,
    receivedAt: new Date(t.clock.now).toISOString(),
  });
});
