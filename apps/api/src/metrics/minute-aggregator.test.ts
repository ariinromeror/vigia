import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appMetricMinutes, closeDb, hostMetricMinutes } from '@vigia/db';
import type { Db } from '@vigia/db';
import { DEFAULT_APP_CARD, type AppInfo, type HostStatus } from '@vigia/shared';
import { validHost } from '../../test/ingest.ts';
import { createTestDb } from '../../test/db.ts';
import { ensureServer } from './ensure-server.ts';
import { createMinuteAggregator } from './minute-aggregator.ts';
import { MetricsError } from './errors.ts';

let db: Db;
let serverId: string;
beforeEach(async () => {
  db = await createTestDb();
  serverId = await ensureServer(db, 'homelab');
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const host = (at: string, over: Partial<HostStatus> = {}): HostStatus => ({ ...validHost, at, ...over });
const app = (over: Partial<AppInfo>): AppInfo => ({
  name: 'web',
  image: 'img',
  state: 'running',
  health: 'none',
  manageable: true,
  restartCount: 0,
  startedAt: null,
  cpuPct: 1,
  memBytes: 1,
  card: DEFAULT_APP_CARD,
  ...over,
});

describe('minute aggregator (host)', () => {
  it('writes one row per minute with avg and max', async () => {
    const agg = createMinuteAggregator(db, serverId);
    await agg.addHost(host('2026-12-11T10:00:05.000Z', { cpuPct: 10, memUsedBytes: 100, diskUsedBytes: 5, load1: 1, netRxBps: 10 }));
    await agg.addHost(host('2026-12-11T10:00:35.000Z', { cpuPct: 30, memUsedBytes: 300, diskUsedBytes: 7, load1: 3, netRxBps: 30 }));
    await agg.flush();
    const rows = await db.select().from(hostMetricMinutes);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      minute: new Date('2026-12-11T10:00:00.000Z'),
      cpuAvg: 20,
      cpuMax: 30,
      memUsedAvg: 200,
      diskUsed: 7,
      load1Avg: 2,
      netRxBpsAvg: 20,
      tempMax: null,
      batteryLevel: null,
    });
  });

  it('crossing the minute flushes the previous one', async () => {
    const agg = createMinuteAggregator(db, serverId);
    await agg.addHost(host('2026-12-11T10:00:30.000Z', { cpuPct: 10 }));
    expect(await db.select().from(hostMetricMinutes)).toHaveLength(0);
    await agg.addHost(host('2026-12-11T10:01:00.000Z', { cpuPct: 50 }));
    const rows = await db.select().from(hostMetricMinutes);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.minute).toStrictEqual(new Date('2026-12-11T10:00:00.000Z'));
    expect(rows[0]?.cpuAvg).toBe(10);
  });

  it('flush on shutdown writes the open minute', async () => {
    const agg = createMinuteAggregator(db, serverId);
    await agg.addHost(host('2026-12-11T10:00:30.000Z', { cpuPct: 40 }));
    await agg.flush();
    await agg.flush();
    const rows = await db.select().from(hostMetricMinutes);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.cpuAvg).toBe(40);
  });

  it('ignores null temperature when computing max', async () => {
    const agg = createMinuteAggregator(db, serverId);
    await agg.addHost(host('2026-12-11T10:00:10.000Z', { tempC: null }));
    await agg.addHost(host('2026-12-11T10:00:20.000Z', { tempC: 55 }));
    await agg.addHost(host('2026-12-11T10:00:30.000Z', { tempC: 50 }));
    await agg.flush();
    expect((await db.select().from(hostMetricMinutes))[0]?.tempMax).toBe(55);
  });

  it('keeps the last battery level of the minute', async () => {
    const agg = createMinuteAggregator(db, serverId);
    const battery = (levelPct: number) => ({ levelPct, pluggedIn: true, healthPct: null });
    await agg.addHost(host('2026-12-11T10:00:10.000Z', { battery: battery(80) }));
    await agg.addHost(host('2026-12-11T10:00:20.000Z', { battery: battery(79) }));
    await agg.flush();
    expect((await db.select().from(hostMetricMinutes))[0]?.batteryLevel).toBe(79);
  });

  it('updates the row when the same minute is written again', async () => {
    const first = createMinuteAggregator(db, serverId);
    await first.addHost(host('2026-12-11T10:00:10.000Z', { cpuPct: 10 }));
    await first.flush();
    const second = createMinuteAggregator(db, serverId);
    await second.addHost(host('2026-12-11T10:00:40.000Z', { cpuPct: 90 }));
    await second.flush();
    const rows = await db.select().from(hostMetricMinutes);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.cpuAvg).toBe(90);
  });

  it('throws MetricsError METRICS_WRITE_FAILED when the write fails', async () => {
    const agg = createMinuteAggregator(db, '00000000-0000-0000-0000-000000000000');
    await agg.addHost(host('2026-12-11T10:00:10.000Z'));
    const err: unknown = await agg.flush().then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(MetricsError);
    expect((err as MetricsError).code).toBe('METRICS_WRITE_FAILED');
  });
});

describe('minute aggregator (apps)', () => {
  it('averages cpu and memory per app', async () => {
    const agg = createMinuteAggregator(db, serverId);
    await agg.addApps({ at: '2026-12-11T10:00:10.000Z', apps: [app({ cpuPct: 10, memBytes: 100 })] });
    await agg.addApps({ at: '2026-12-11T10:00:40.000Z', apps: [app({ cpuPct: 30, memBytes: 300 })] });
    await agg.flush();
    const rows = await db.select().from(appMetricMinutes);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ appName: 'web', cpuAvg: 20, memAvg: 200 });
  });

  it('skips apps with no cpu or memory reading', async () => {
    const agg = createMinuteAggregator(db, serverId);
    await agg.addApps({
      at: '2026-12-11T10:00:10.000Z',
      apps: [app({ name: 'a', cpuPct: null }), app({ name: 'b', memBytes: null }), app({ name: 'c' })],
    });
    await agg.flush();
    const rows = await db.select().from(appMetricMinutes);
    expect(rows.map((r) => r.appName)).toStrictEqual(['c']);
  });

  it('an app with memory but no cpu writes no row', async () => {
    const agg = createMinuteAggregator(db, serverId);
    await agg.addApps({ at: '2026-12-11T10:00:10.000Z', apps: [app({ cpuPct: null, memBytes: 500 })] });
    await agg.flush();
    expect(await db.select().from(appMetricMinutes)).toEqual([]);
  });
});
