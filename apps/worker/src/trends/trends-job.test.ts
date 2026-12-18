import { afterEach, describe, expect, it } from 'vitest';
import { alertOutbox, appCards, appMetricMinutes, closeDb, createDb, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { runTrends } from './trends-job.ts';
import { weeklyTrends } from './weekly-trends.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

const now = new Date('2026-12-12T09:10:00Z');
const MB = 1024 * 1024;

async function setup(): Promise<{ d: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  return { d: db, serverId: server?.id ?? '' };
}

/** One sample per day for 14 days before today: first week (older) prevMb, last week currMb. */
async function seedMemory(d: Db, serverId: string, prevMb: number, currMb: number): Promise<void> {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    serverId,
    appName: 'web',
    minute: new Date(Date.UTC(2026, 11, 12 - 14 + i, 12, 0)),
    cpuAvg: 1,
    memAvg: (i < 7 ? prevMb : currMb) * MB,
  }));
  await d.insert(appMetricMinutes).values(rows);
}

describe('weeklyTrends', () => {
  it('finds a memory rise between the two weeks', async () => {
    const { d, serverId } = await setup();
    await seedMemory(d, serverId, 228, 308);
    expect(await weeklyTrends(d, serverId, now, 30)).toEqual([{ app: 'web', metric: 'memory', pct: 35 }]);
  });

  it('finds nothing when memory is flat', async () => {
    const { d, serverId } = await setup();
    await seedMemory(d, serverId, 300, 300);
    expect(await weeklyTrends(d, serverId, now, 30)).toEqual([]);
  });
});

describe('runTrends', () => {
  it('raises the trends alert with app and percent', async () => {
    const { d, serverId } = await setup();
    await seedMemory(d, serverId, 228, 308);
    await runTrends({ db: d, serverId, now, log: () => undefined });
    const [row] = await d.select().from(alertOutbox);
    expect(row?.ruleId).toBe('trends');
    expect(JSON.stringify(row)).toContain('35');
  });

  it('a test app trend does not alert', async () => {
    const { d, serverId } = await setup();
    await seedMemory(d, serverId, 228, 308);
    await d.insert(appCards).values({ serverId, appName: 'web', kind: 'test' });
    await runTrends({ db: d, serverId, now, log: () => undefined });
    expect(await d.select().from(alertOutbox)).toHaveLength(0);
  });

  it('never throws: logs TRENDS_FAILED', async () => {
    const { d, serverId } = await setup();
    await closeDb(d);
    const logs: string[] = [];
    await runTrends({ db: d, serverId, now, log: (m) => logs.push(m) });
    expect(logs[0]).toContain('TRENDS_FAILED');
    db = undefined;
  });
});
