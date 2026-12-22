import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { alertOutbox, auditLog, closeDb, createDb, problems, repairs, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { runRepairWatch } from './repair-watch.ts';

const DAY = 86_400_000;
const APPLIED = new Date('2026-12-10T10:00:00.000Z');
const at = (days: number, extraMs = 0) => new Date(APPLIED.getTime() + days * DAY + extraMs);

let db: Db;
let serverId: string;

beforeEach(async () => {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  serverId = server?.id ?? '';
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

/** A watched repair: its problem is resolved and last seen `seen`. */
async function watched(seen: Date, state = 'watching'): Promise<{ repairId: string; problemId: string }> {
  const [problem] = await db
    .insert(problems)
    .values({
      serverId,
      fingerprint: `fp-${String(Math.random())}`,
      source: 'container',
      kind: 'app-error',
      title: 'Boom',
      sample: 'boom',
      apps: ['shop'],
      status: 'resolved',
      resolvedAt: APPLIED,
      count: 1,
      firstSeen: new Date('2026-12-01T00:00:00.000Z'),
      lastSeen: seen,
    })
    .returning();
  const [repair] = await db
    .insert(repairs)
    .values({
      serverId,
      problemId: problem?.id ?? '',
      state,
      origin: 'panel',
      problemOpenedAt: new Date('2026-12-01T00:00:00.000Z'),
      appliedAt: APPLIED,
    })
    .returning();
  return { repairId: repair?.id ?? '', problemId: problem?.id ?? '' };
}

const repairRow = async (id: string) => (await db.select().from(repairs).where(eq(repairs.id, id)))[0];
const problemRow = async (id: string) => (await db.select().from(problems).where(eq(problems.id, id)))[0];
const run = (now: Date) => runRepairWatch({ db, serverId, now: () => now });

describe('runRepairWatch', () => {
  it('7 days to the minute without coming back is repaired', async () => {
    const { repairId } = await watched(APPLIED);
    expect(await run(at(7))).toEqual({ repaired: 1, cameBack: 0 });
    expect(await repairRow(repairId)).toMatchObject({ state: 'repaired', closedAt: at(7) });
  });

  it('6 days and 23 hours is still watching', async () => {
    const { repairId } = await watched(APPLIED);
    expect(await run(at(7, -3_600_000))).toEqual({ repaired: 0, cameBack: 0 });
    expect((await repairRow(repairId))?.state).toBe('watching');
  });

  it('comes back on the sixth day: failed, problem open again and one repair-back notice', async () => {
    const { repairId, problemId } = await watched(at(6));
    expect(await run(at(6, 60_000))).toEqual({ repaired: 0, cameBack: 1 });
    expect(await repairRow(repairId)).toMatchObject({ state: 'failed', failReason: 'came-back' });
    expect((await problemRow(problemId))?.status).toBe('open');
    const notices = await db.select().from(alertOutbox);
    expect(notices.map((n) => n.ruleId)).toEqual(['repair-back']);
  });

  it('a failure 1 minute after applying does not count (2 minute margin)', async () => {
    const { repairId } = await watched(at(0, 60_000));
    expect(await run(at(1))).toEqual({ repaired: 0, cameBack: 0 });
    expect((await repairRow(repairId))?.state).toBe('watching');
  });

  it('counts from applied_at, not from when the worker started', async () => {
    const { repairId } = await watched(APPLIED);
    // The worker was down for 9 days; the first run after it still closes the repair.
    await run(at(9));
    expect((await repairRow(repairId))?.state).toBe('repaired');
  });

  it('leaves repairs in other states alone', async () => {
    const waiting = await watched(at(6), 'waiting');
    expect(await run(at(8))).toEqual({ repaired: 0, cameBack: 0 });
    expect((await repairRow(waiting.repairId))?.state).toBe('waiting');
  });

  it('writes an audit line for each move, by vigia', async () => {
    await watched(APPLIED);
    await run(at(7));
    const [line] = await db.select().from(auditLog);
    expect(line).toMatchObject({ event: 'repair.state', actor: 'vigia', kind: 'repair' });
    expect(line?.detail).toEqual({ from: 'watching', to: 'repaired' });
  });
});
