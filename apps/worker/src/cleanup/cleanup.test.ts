import { afterEach, describe, expect, it } from 'vitest';
import {
  appMetricMinutes,
  checkResults,
  closeDb,
  createDb,
  hostMetricMinutes,
  internetOutages,
  runMigrations,
  servers,
  webChecks,
} from '@vigia/db';
import type { Db } from '@vigia/db';
import { runCleanup } from './cleanup.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

const now = new Date('2026-06-01T00:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const host = { cpuAvg: 1, cpuMax: 1, memUsedAvg: 1, swapUsedAvg: 0, diskUsed: 1, load1Avg: 1, netRxBpsAvg: 0, netTxBpsAvg: 0 };

describe('runCleanup', () => {
  it('deletes old rows and keeps recent ones', async () => {
    db = await createDb({ nodeEnv: 'test' });
    await runMigrations(db);
    const [server] = await db.select().from(servers);
    const serverId = server?.id ?? '';
    const [check] = await db
      .insert(webChecks)
      .values({ serverId, name: 'T', url: 'http://x', kind: 'container', intervalS: 60, timeoutS: 5 })
      .returning();
    const checkId = check?.id ?? '';
    await db.insert(hostMetricMinutes).values([
      { serverId, minute: daysAgo(400), ...host },
      { serverId, minute: daysAgo(10), ...host },
    ]);
    await db.insert(appMetricMinutes).values([
      { serverId, appName: 'a', minute: daysAgo(400), cpuAvg: 1, memAvg: 1 },
      { serverId, appName: 'a', minute: daysAgo(10), cpuAvg: 1, memAvg: 1 },
    ]);
    await db.insert(internetOutages).values([
      { serverId, startedAt: daysAgo(401), endedAt: daysAgo(400) },
      { serverId, startedAt: daysAgo(20), endedAt: daysAgo(19) },
      { serverId, startedAt: daysAgo(500) }, // still open: never deleted
    ]);
    await db.insert(checkResults).values([
      { checkId, at: daysAgo(31), status: 'up' },
      { checkId, at: daysAgo(5), status: 'up' },
    ]);

    const deleted = await runCleanup({ db, now: () => now });

    expect(deleted).toBe(4);
    expect(await db.select().from(hostMetricMinutes)).toHaveLength(1);
    expect(await db.select().from(appMetricMinutes)).toHaveLength(1);
    expect(await db.select().from(internetOutages)).toHaveLength(2);
    expect(await db.select().from(checkResults)).toHaveLength(1);
  });
});
