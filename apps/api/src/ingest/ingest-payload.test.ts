import { afterEach, beforeEach, expect, it } from 'vitest';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validApps, validHost } from '../../test/ingest.ts';

const HOST = '/api/internal/ingest/host';
const APPS = '/api/internal/ingest/apps';
let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

it('rejects invalid body (400 INGEST_INVALID)', async () => {
  const res = await signedPost(t, HOST, { ...validHost, cpuPct: 500 });
  expect(res.statusCode).toBe(400);
  expect(res.json()).toStrictEqual({ error: 'INGEST_INVALID' });
});

it('rejects malformed json (400 INGEST_INVALID) once it is signed', async () => {
  const res = await signedPost(t, HOST, null, { rawBody: '{not json' });
  expect(res.statusCode).toBe(400);
  expect(res.json()).toStrictEqual({ error: 'INGEST_INVALID' });
});

it('does not reveal body problems to an unsigned caller', async () => {
  const res = await signedPost(t, HOST, null, { rawBody: '{not json', sign: false });
  expect(res.statusCode).toBe(401);
});

it('accepts signed apps snapshot (204)', async () => {
  const res = await signedPost(t, APPS, validApps);
  expect(res.statusCode).toBe(204);
});

it('stores the latest host status', async () => {
  await signedPost(t, HOST, validHost);
  expect(t.app.latest.getHost()?.status).toStrictEqual(validHost);
});

it('stores the latest apps snapshot', async () => {
  await signedPost(t, APPS, validApps);
  expect(t.app.latest.getApps()?.snapshot).toStrictEqual(validApps);
});

it('does not store anything from a rejected request', async () => {
  await signedPost(t, HOST, validHost, { remoteAddress: '203.0.113.9' });
  expect(t.app.latest.getHost()).toBeNull();
});
