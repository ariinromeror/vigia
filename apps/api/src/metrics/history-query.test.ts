import { afterEach, beforeEach, expect, it } from 'vitest';
import { appMetricMinutes, hostMetricMinutes, servers } from '@vigia/db';
import { buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';

let t: TestApp;
let serverId: string;
beforeEach(async () => {
  t = await buildTestApp();
  const [server] = await t.db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  serverId = server.id;
});
afterEach(async () => {
  await t.close();
});

const MINUTE = 60_000;

function hostRow(minute: number, cpu: number, temp: number | null = null) {
  return {
    serverId, minute: new Date(minute), cpuAvg: cpu, cpuMax: cpu, memUsedAvg: 100, swapUsedAvg: 1,
    diskUsed: 50, tempMax: temp, load1Avg: 0.5, netRxBpsAvg: 10, netTxBpsAvg: 20, batteryLevel: null,
  };
}

/** Each login spends a TOTP code, so a test that calls get() many times shares one cookie. */
async function getAll(urls: string[], withSession: boolean) {
  const headers = withSession ? { cookie: sessionCookie(await login(t)) } : {};
  return Promise.all(urls.map((url) => t.app.inject({ method: 'GET', url, headers })));
}
async function get(url: string) {
  const [res] = await getAll([url], true);
  if (!res) throw new Error('test: no response');
  return res;
}

it('1h returns 60 buckets of 60 s', async () => {
  const last = Math.floor(t.clock.now / MINUTE) * MINUTE;
  const rows = Array.from({ length: 60 }, (_, i) => hostRow(last - i * MINUTE, i));
  await t.db.insert(hostMetricMinutes).values(rows);
  const res = await get('/api/metrics/host?range=1h');
  expect(res.statusCode).toBe(200);
  const body = res.json<{ range: string; bucketS: number; points: { t: string; cpu: number }[] }>();
  expect(body.range).toBe('1h');
  expect(body.bucketS).toBe(60);
  expect(body.points).toHaveLength(60);
  expect(body.points[0]?.t).toBe(new Date(last - 59 * MINUTE).toISOString());
  expect(body.points[59]?.cpu).toBe(0);
});

it('1y groups by day', async () => {
  const day = Date.parse('2023-11-13T00:00:00.000Z');
  const hour = 60 * MINUTE;
  await t.db.insert(hostMetricMinutes).values([
    hostRow(day + hour, 10, 40),
    hostRow(day + 5 * hour, 30, 60),
    hostRow(day + 24 * hour + 2 * hour, 50),
  ]);
  const res = await get('/api/metrics/host?range=1y');
  const body = res.json<{ bucketS: number; points: Record<string, unknown>[] }>();
  expect(body.bucketS).toBe(86400);
  expect(body.points).toHaveLength(2);
  expect(body.points[0]).toMatchObject({ t: '2023-11-13T00:00:00.000Z', cpu: 20, temp: 60, disk: 50, battery: null });
  expect(body.points[1]).toMatchObject({ t: '2023-11-14T00:00:00.000Z', cpu: 50, temp: null });
});

it('leaves out readings older than the range', async () => {
  await t.db.insert(hostMetricMinutes).values(hostRow(t.clock.now - 2 * 60 * MINUTE, 1));
  const res = await get('/api/metrics/host?range=1h');
  expect(res.json<{ points: unknown[] }>().points).toHaveLength(0);
});

it('invalid range is 400', async () => {
  const urls = ['/api/metrics/host?range=2h', '/api/metrics/host', '/api/apps/web/metrics?range=x'];
  for (const res of await getAll(urls, true)) {
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'INVALID_RANGE' });
  }
});

it('requires session (401)', async () => {
  for (const res of await getAll(['/api/metrics/host?range=1h', '/api/apps/web/metrics?range=1h'], false)) {
    expect(res.statusCode).toBe(401);
    expect(res.json()).toStrictEqual({ error: 'AUTH_REQUIRED' });
  }
});

it('app metrics returns cpu and mem', async () => {
  const last = Math.floor(t.clock.now / MINUTE) * MINUTE;
  const row = (appName: string, i: number, cpuAvg: number) => ({
    serverId, appName, minute: new Date(last - i * MINUTE), cpuAvg, memAvg: 1000,
  });
  await t.db.insert(appMetricMinutes).values([row('web', 1, 10), row('web', 0, 20), row('db', 0, 99)]);
  const res = await get('/api/apps/web/metrics?range=1h');
  expect(res.statusCode).toBe(200);
  expect(res.json()).toStrictEqual({
    range: '1h',
    bucketS: 60,
    points: [
      { t: new Date(last - MINUTE).toISOString(), cpu: 10, mem: 1000 },
      { t: new Date(last).toISOString(), cpu: 20, mem: 1000 },
    ],
  });
});
