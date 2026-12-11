import { afterEach, beforeEach, expect, it } from 'vitest';
import { ORIGIN, buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signHeaders, signedPost, validHost } from '../../test/ingest.ts';

const HOST = '/api/internal/ingest/host';
let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

it('accepts signed host status from gatekeeper ip (204)', async () => {
  const res = await signedPost(t, HOST, validHost);
  expect(res.statusCode).toBe(204);
});

it('rejects unsigned (401 INGEST_SIGNATURE)', async () => {
  const res = await signedPost(t, HOST, validHost, { sign: false });
  expect(res.statusCode).toBe(401);
  expect(res.json()).toMatchObject({ error: 'INGEST_SIGNATURE', reason: 'missing-headers' });
});

it('rejects a body changed after signing (401 INGEST_SIGNATURE)', async () => {
  const headers = signHeaders(t, HOST, JSON.stringify(validHost));
  const res = await signedPost(t, HOST, { ...validHost, cpuPct: 99 }, { sign: false, headers });
  expect(res.statusCode).toBe(401);
  expect(res.json()).toMatchObject({ error: 'INGEST_SIGNATURE', reason: 'bad-signature' });
});

it('rejects other source ip (403)', async () => {
  const res = await signedPost(t, HOST, validHost, { remoteAddress: '203.0.113.9' });
  expect(res.statusCode).toBe(403);
  expect(res.json()).toStrictEqual({ error: 'INGEST_SOURCE' });
});

it('rejects replayed request', async () => {
  const headers = signHeaders(t, HOST, JSON.stringify(validHost));
  const first = await signedPost(t, HOST, validHost, { sign: false, headers });
  const second = await signedPost(t, HOST, validHost, { sign: false, headers });
  expect(first.statusCode).toBe(204);
  expect(second.statusCode).toBe(401);
  expect(second.json()).toMatchObject({ error: 'INGEST_SIGNATURE', reason: 'replayed' });
});

it('does not ask for csrf on /api/internal', async () => {
  const res = await signedPost(t, HOST, validHost);
  expect(res.statusCode).not.toBe(403);
});

it('still asks for csrf on other POST /api routes', async () => {
  const cookie = sessionCookie(await login(t));
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/auth/logout',
    headers: { cookie, origin: ORIGIN },
  });
  expect(res.statusCode).toBe(403);
  expect(res.json()).toStrictEqual({ error: 'csrf' });
});
