import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { backupRuns, restoreTests } from './backups.ts';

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

describe('backups schema', () => {
  it('applies defaults to a new backup run', async () => {
    const { db: d, serverId } = await setup();
    const now = new Date();
    const [row] = await d
      .insert(backupRuns)
      .values({ serverId, status: 'ok', startedAt: now, finishedAt: now })
      .returning();
    expect(row?.offsite).toBe(false);
    expect(row?.items).toEqual({});
    expect(row?.sizeBytes).toBeNull();
    expect(row?.errorCode).toBeNull();
  });

  it('stores a failed run with its error name', async () => {
    const { db: d, serverId } = await setup();
    const now = new Date();
    const [row] = await d
      .insert(backupRuns)
      .values({ serverId, status: 'failed', startedAt: now, finishedAt: now, errorCode: 'BACKUP_DUMP_FAILED', errorMessage: 'pg_dump exited 1' })
      .returning();
    expect(row?.errorCode).toBe('BACKUP_DUMP_FAILED');
  });

  it('links a restore test to its backup run and keeps the checks', async () => {
    const { db: d, serverId } = await setup();
    const now = new Date();
    const [run] = await d
      .insert(backupRuns)
      .values({ serverId, status: 'ok', startedAt: now, finishedAt: now })
      .returning();
    if (!run) throw new Error('test: run not inserted');
    const [test] = await d
      .insert(restoreTests)
      .values({ serverId, at: now, backupRunId: run.id, status: 'ok', checks: { problems: 3 } })
      .returning();
    expect(test?.backupRunId).toBe(run.id);
    expect(test?.checks).toEqual({ problems: 3 });
  });

  it('keeps a restore test when its backup run is deleted', async () => {
    const { db: d, serverId } = await setup();
    const now = new Date();
    const [run] = await d
      .insert(backupRuns)
      .values({ serverId, status: 'ok', startedAt: now, finishedAt: now })
      .returning();
    if (!run) throw new Error('test: run not inserted');
    await d.insert(restoreTests).values({ serverId, at: now, backupRunId: run.id, status: 'ok' });
    await d.delete(backupRuns);
    const rows = await d.select().from(restoreTests);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.backupRunId).toBeNull();
  });
});
