import { afterEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { checkResults, internetOutages, webChecks } from './checks.ts';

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

const checkRow = { name: 'Blog', url: 'https://example.com', kind: 'render', intervalS: 3600, timeoutS: 90 };

describe('checks schema', () => {
  it('creates the three check tables', async () => {
    const { db: d } = await setup();
    const res = await d.execute(
      sql`select table_name from information_schema.tables where table_name in ('web_checks','check_results','internet_outages')`,
    );
    expect(res.rows).toHaveLength(3);
  });

  it('web check defaults to enabled with a generated id', async () => {
    const { db: d, serverId } = await setup();
    const [row] = await d.insert(webChecks).values({ serverId, ...checkRow }).returning();
    expect(row?.enabled).toBe(true);
    expect(row?.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('deleting a check deletes its results (cascade)', async () => {
    const { db: d, serverId } = await setup();
    const [check] = await d.insert(webChecks).values({ serverId, ...checkRow }).returning();
    if (!check) throw new Error('test: check not inserted');
    await d.insert(checkResults).values({ checkId: check.id, at: new Date(), status: 'up' });
    await d.delete(webChecks).where(eq(webChecks.id, check.id));
    expect(await d.select().from(checkResults)).toHaveLength(0);
  });

  it('stores an open internet outage', async () => {
    const { db: d, serverId } = await setup();
    const [row] = await d.insert(internetOutages).values({ serverId, startedAt: new Date() }).returning();
    expect(row?.endedAt).toBeNull();
  });
});
