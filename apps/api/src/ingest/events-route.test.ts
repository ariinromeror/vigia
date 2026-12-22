import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { problems } from '@vigia/db';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost } from '../../test/ingest.ts';
import type { SnapshotScheduler } from '../repairs/report/log-snapshot.ts';

const EVENTS = '/api/internal/ingest/events';
let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

function event(i: number) {
  return {
    key: createHash('sha256')
      .update(`e${String(i)}`)
      .digest('hex'),
    at: new Date(t.clock.now - 1000).toISOString(),
    source: 'container',
    kind: 'app-error',
    app: 'web',
    unit: null,
    message: `ERROR boom ${String(i)}`,
    fields: {},
  };
}

it('accepts signed batch (204)', async () => {
  const res = await signedPost(t, EVENTS, { events: [event(1), event(2)] });
  expect(res.statusCode).toBe(204);
  const rows = await t.db.select().from(problems);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.count).toBe(2);
});

it('rejects unsigned (401)', async () => {
  const res = await signedPost(t, EVENTS, { events: [event(1)] }, { sign: false });
  expect(res.statusCode).toBe(401);
  expect(res.json()).toMatchObject({ error: 'INGEST_SIGNATURE' });
});

it('rejects 101 events (400 INGEST_INVALID)', async () => {
  const events = Array.from({ length: 101 }, (_, i) => event(i));
  const res = await signedPost(t, EVENTS, { events });
  expect(res.statusCode).toBe(400);
  expect(res.json()).toMatchObject({ error: 'INGEST_INVALID' });
});

it('holds an error that arrives while Vigía is starting', async () => {
  const at = new Date(t.clock.now);
  await t.close();
  t = await buildTestApp({}, { startupAnchors: { bootAt: new Date(0), vigiaStartAt: at } });
  await signedPost(t, EVENTS, { events: [event(1)] });
  const [row] = await t.db.select().from(problems);
  expect(row?.startupOnly).toBe(true);
});

it('asks for a log snapshot of the app when a batch opens a problem', async () => {
  const calls: { id: string; app: string }[][] = [];
  const snapshots: SnapshotScheduler = { schedule: (list) => calls.push(list), flush: () => Promise.resolve() };
  await t.close();
  t = await buildTestApp({}, { snapshots });
  await signedPost(t, EVENTS, { events: [event(1)] });
  const [row] = await t.db.select().from(problems);
  expect(calls).toEqual([[{ id: row?.id, app: 'web' }]]);
});
