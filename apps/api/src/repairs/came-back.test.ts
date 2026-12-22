import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { alertOutbox, auditLog, closeDb, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../../test/db.ts';
import { firstServerId, insertProblemWithEvent } from '../noise/noise-fixtures.ts';
import { repairsCameBack } from './came-back.ts';
import { moveRepair, openRepair } from './repair-store.ts';
import { getRepair } from './repair-views.ts';

const T0 = new Date('2026-12-21T10:00:00.000Z');
const T1 = new Date('2026-12-21T11:00:00.000Z');

let db: Db;
let serverId: string;

beforeEach(async () => {
  db = await createTestDb();
  serverId = await firstServerId(db);
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

async function repairIn(state: 'in-progress' | 'waiting' | 'watching'): Promise<{ problemId: string; repairId: string }> {
  const problemId = await insertProblemWithEvent(db, serverId);
  const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
  await moveRepair(db, serverId, repair.id, 'in-progress', T0);
  if (state === 'waiting') await moveRepair(db, serverId, repair.id, 'waiting', T0);
  if (state === 'watching') await moveRepair(db, serverId, repair.id, 'watching', T0);
  return { problemId, repairId: repair.id };
}
const ref = (id: string) => ({ id, title: 'ERROR boom', app: 'shop', kind: 'app-error' });

describe('repairsCameBack', () => {
  it('fails the watching repair with came-back and returns the problem', async () => {
    const { problemId, repairId } = await repairIn('watching');
    const back = await repairsCameBack(db, serverId, [ref(problemId)], T1);
    expect(back.map((p) => p.id)).toEqual([problemId]);
    expect(await getRepair(db, serverId, repairId)).toMatchObject({ state: 'failed', failReason: 'came-back' });
    const lines = await db.select().from(auditLog);
    expect(lines.at(-1)?.detail).toEqual({ from: 'watching', to: 'failed', reason: 'came-back' });
  });

  it('leaves alone a problem with no repair or a repair that is not watching', async () => {
    const bare = await insertProblemWithEvent(db, serverId);
    const { problemId, repairId } = await repairIn('waiting');
    expect(await repairsCameBack(db, serverId, [ref(bare), ref(problemId)], T1)).toEqual([]);
    expect((await getRepair(db, serverId, repairId))?.state).toBe('waiting');
  });

  it('does nothing for an empty list', async () => {
    expect(await repairsCameBack(db, serverId, [], T1)).toEqual([]);
  });
});

describe('a batch that reopens a watched problem', () => {
  it('queues one repair-back notice and no problem-new for it', async () => {
    const { buildTestApp } = await import('../../test/app.ts');
    const { signedPost } = await import('../../test/ingest.ts');
    const t = await buildTestApp();
    try {
      const sent = (n: number) => ({
        key: String(n).repeat(64).slice(0, 64),
        at: new Date(t.clock.now - 1000).toISOString(),
        source: 'container',
        kind: 'app-error',
        app: 'web',
        unit: null,
        message: 'ERROR boom',
        fields: {},
      });
      await signedPost(t, '/api/internal/ingest/events', { events: [sent(1)] });
      const [problem] = await t.db.select().from(problems);
      const sid = problem?.serverId ?? '';
      const pid = problem?.id ?? '';
      await t.db.delete(alertOutbox);
      const before = new Date(t.clock.now - 60_000);
      const { repair } = await openRepair(t.db, sid, pid, 'panel', before);
      await moveRepair(t.db, sid, repair.id, 'in-progress', before);
      await moveRepair(t.db, sid, repair.id, 'watching', before);
      t.clock.now += 5000;
      await signedPost(t, '/api/internal/ingest/events', { events: [sent(2)] });
      expect((await t.db.select().from(problems).where(eq(problems.id, pid)))[0]?.status).toBe('open');
      expect((await getRepair(t.db, sid, repair.id))?.state).toBe('failed');
      const rows = await t.db.select().from(alertOutbox);
      expect(rows.map((r) => r.ruleId)).toEqual(['repair-back']);
    } finally {
      await t.close();
    }
  });
});
