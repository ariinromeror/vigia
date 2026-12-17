import { afterEach, beforeEach, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { appMetricMinutes, hostMetricMinutes } from '@vigia/db';
import { DEFAULT_APP_CARD } from '@vigia/shared';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validApps, validHost } from '../../test/ingest.ts';

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

const HOST = '/api/internal/ingest/host';
const APPS = '/api/internal/ingest/apps';
const webApp = {
  name: 'web',
  image: 'i',
  state: 'running',
  health: 'none',
  manageable: true,
  restartCount: 0,
  startedAt: null,
  cpuPct: 5,
  memBytes: 9,
  card: DEFAULT_APP_CARD,
};

it('stores the first minute once a report of the next minute arrives', async () => {
  await signedPost(t, HOST, { ...validHost, at: '2026-12-11T10:00:10.000Z' });
  await signedPost(t, HOST, { ...validHost, at: '2026-12-11T10:01:10.000Z' });
  const rows = await t.db.select().from(hostMetricMinutes);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.minute).toStrictEqual(new Date('2026-12-11T10:00:00.000Z'));
});

it('stores app minutes the same way', async () => {
  await signedPost(t, APPS, { ...validApps, at: '2026-12-11T10:00:10.000Z', apps: [webApp] });
  await signedPost(t, APPS, { ...validApps, at: '2026-12-11T10:01:10.000Z', apps: [webApp] });
  expect(await t.db.select().from(appMetricMinutes)).toHaveLength(1);
});

it('writes the open minute when the server closes', async () => {
  await signedPost(t, HOST, { ...validHost, at: '2026-12-11T10:00:10.000Z' });
  await t.app.close();
  expect(await t.db.select().from(hostMetricMinutes)).toHaveLength(1);
});

it('still answers 204 when the metrics write fails', async () => {
  await t.db.execute(sql`drop table host_metric_minutes`);
  await signedPost(t, HOST, { ...validHost, at: '2026-12-11T10:00:10.000Z' });
  const res = await signedPost(t, HOST, { ...validHost, at: '2026-12-11T10:01:10.000Z' });
  expect(res.statusCode).toBe(204);
  expect(t.app.latest.getHost()?.status.at).toBe('2026-12-11T10:01:10.000Z');
});
