import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupRuns, restoreTests } from '@vigia/db';
import type { BackupsOverview } from '@vigia/shared';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';

// The test clock starts at 2023-11-14T22:13:20Z.
const HOUR = 3600 * 1000;

describe('backups routes', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });
  const ago = (hours: number) => new Date(k.t.clock.now - hours * HOUR);
  const addRun = async (hours: number, over: Partial<typeof backupRuns.$inferInsert> = {}) => {
    const [row] = await k.t.db
      .insert(backupRuns)
      .values({ serverId: k.serverId, status: 'ok', startedAt: ago(hours), finishedAt: ago(hours), ...over })
      .returning();
    return row;
  };
  const get = async (): Promise<BackupsOverview> => (await k.send('GET', '/api/backups')).json<BackupsOverview>();

  it('GET /api/backups needs a session', async () => {
    expect((await k.send('GET', '/api/backups', undefined, {})).statusCode).toBe(401);
  });

  it('answers an empty state with the next run', async () => {
    const body = await get();
    expect(body).toMatchObject({ lastRun: null, lastOkRun: null, lastRestore: null, history: [] });
    expect(Date.parse(body.nextRunAt)).toBeGreaterThan(k.t.clock.now);
  });

  it('separates the last run from the last good run', async () => {
    const good = await addRun(30);
    const bad = await addRun(2, { status: 'failed', errorCode: 'BACKUP_DUMP_FAILED' });
    await addRun(5, { status: 'local_only' });
    const body = await get();
    expect(body.lastRun?.id).toBe(bad?.id);
    expect(body.lastOkRun?.id).toBe(good?.id);
    expect(body.history.map((r) => r.status)).toStrictEqual(['failed', 'local_only', 'ok']);
  });

  it('keeps the newest 30 runs and returns the latest restore test', async () => {
    for (let i = 1; i <= 32; i += 1) await addRun(i);
    const run = await addRun(1);
    await k.t.db.insert(restoreTests).values({ serverId: k.serverId, at: ago(10), backupRunId: run?.id ?? null, status: 'failed' });
    await k.t.db.insert(restoreTests).values({ serverId: k.serverId, at: ago(3), backupRunId: run?.id ?? null, status: 'ok' });
    const body = await get();
    expect(body.history).toHaveLength(30);
    expect(body.lastRestore?.status).toBe('ok');
  });
});
