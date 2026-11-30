import { afterEach, beforeEach, expect, it } from 'vitest';
import { buildTestApp } from '../test/app.ts';
import type { TestApp } from '../test/app.ts';
import { closeDb } from './db/client.ts';

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

it('answers ok when the database works', async () => {
  const res = await t.app.inject({ method: 'GET', url: '/api/health' });
  expect(res.statusCode).toBe(200);
  expect(res.json()).toStrictEqual({ status: 'ok' });
});

it('answers 503 without details when the database is closed', async () => {
  await closeDb(t.db);
  const res = await t.app.inject({ method: 'GET', url: '/api/health' });
  expect(res.statusCode).toBe(503);
  expect(res.json()).toStrictEqual({ status: 'error' });
});
