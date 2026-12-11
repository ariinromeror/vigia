import { afterEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { appMetricMinutes, hostMetricMinutes } from './metrics.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function setup(): Promise<{ db: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return { db, serverId: server.id };
}

const minute = new Date('2026-12-11T10:00:00.000Z');
const hostRow = {
  minute,
  cpuAvg: 1,
  cpuMax: 2,
  memUsedAvg: 3,
  swapUsedAvg: 0,
  diskUsed: 4,
  load1Avg: 0.1,
  netRxBpsAvg: 0,
  netTxBpsAvg: 0,
};

function pgCode(err: unknown): unknown {
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  return e.cause?.code ?? e.code;
}

describe('metrics schema', () => {
  it('creates both metric tables', async () => {
    const { db: d } = await setup();
    const res = await d.execute(
      sql`select table_name from information_schema.tables where table_name in ('host_metric_minutes','app_metric_minutes')`,
    );
    expect(res.rows).toHaveLength(2);
  });

  it('rejects a duplicate host minute (primary key)', async () => {
    const { db: d, serverId } = await setup();
    await d.insert(hostMetricMinutes).values({ serverId, ...hostRow });
    const err: unknown = await d
      .insert(hostMetricMinutes)
      .values({ serverId, ...hostRow })
      .then(() => null, (e: unknown) => e);
    expect(pgCode(err)).toBe('23505');
  });

  it('rejects a duplicate app minute (primary key)', async () => {
    const { db: d, serverId } = await setup();
    const row = { serverId, appName: 'web', minute, cpuAvg: 1, memAvg: 2 };
    await d.insert(appMetricMinutes).values(row);
    const err: unknown = await d.insert(appMetricMinutes).values(row).then(() => null, (e: unknown) => e);
    expect(pgCode(err)).toBe('23505');
  });

  it('deletes metrics when the server is deleted (cascade)', async () => {
    const { db: d, serverId } = await setup();
    await d.insert(hostMetricMinutes).values({ serverId, ...hostRow });
    await d.delete(servers);
    expect(await d.select().from(hostMetricMinutes)).toHaveLength(0);
  });
});
