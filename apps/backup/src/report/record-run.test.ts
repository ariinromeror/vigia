import { afterEach, describe, expect, it } from 'vitest';
import { backupRuns, closeDb, createDb, restoreTests, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { recordRestoreTest, recordRun } from './record-run.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db).catch(() => undefined);
  db = undefined;
});

async function setup(): Promise<{ d: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  return { d: db, serverId: server?.id ?? '' };
}
const at = new Date('2026-12-13T04:00:00Z');

describe('record-run', () => {
  it('stores a backup run and returns its id', async () => {
    const { d, serverId } = await setup();
    const id = await recordRun(d, {
      serverId, status: 'ok', sizeBytes: 10, offsite: true, items: { postgres: true },
      startedAt: at, finishedAt: at,
    });
    const rows = await d.select().from(backupRuns);
    expect(rows[0]).toMatchObject({ id, status: 'ok', sizeBytes: 10, offsite: true });
  });

  it('stores a restore test', async () => {
    const { d, serverId } = await setup();
    await recordRestoreTest(d, { serverId, status: 'ok', checks: { problems: 1 }, at, backupRunId: null });
    expect((await d.select().from(restoreTests))[0]?.status).toBe('ok');
  });

  it('database down fails with BACKUP_RECORD_FAILED', async () => {
    const { d, serverId } = await setup();
    await closeDb(d);
    await expect(
      recordRun(d, { serverId, status: 'ok', offsite: true, items: {}, startedAt: at, finishedAt: at }),
    ).rejects.toMatchObject({ code: 'BACKUP_RECORD_FAILED' });
    await expect(
      recordRestoreTest(d, { serverId, status: 'ok', checks: {}, at, backupRunId: null }),
    ).rejects.toMatchObject({ code: 'BACKUP_RECORD_FAILED' });
  });
});
