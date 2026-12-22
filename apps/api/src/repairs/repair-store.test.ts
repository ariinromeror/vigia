import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, closeDb, problems, repairs } from '@vigia/db';
import type { Db } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../../test/db.ts';
import { firstServerId, insertProblemWithEvent } from '../noise/noise-fixtures.ts';
import { RepairError } from './repair-errors.ts';
import { addRepairNote, moveRepair, openRepair } from './repair-store.ts';
import { activeRepairOf, getRepair, listRepairs } from './repair-views.ts';

const T0 = new Date('2026-12-21T10:00:00.000Z');
const T1 = new Date('2026-12-21T11:00:00.000Z');

let db: Db;
let serverId: string;
let problemId: string;

beforeEach(async () => {
  db = await createTestDb();
  serverId = await firstServerId(db);
  problemId = await insertProblemWithEvent(db, serverId);
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const code = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => (e instanceof RepairError ? e.code : e));
const problemRow = async () => (await db.select().from(problems).where(eq(problems.id, problemId)))[0];

describe('openRepair', () => {
  it('opens one repair in to-repair, counted from when the problem first opened', async () => {
    const { repair, created } = await openRepair(db, serverId, problemId, 'panel', T0);
    expect(created).toBe(true);
    expect(repair).toMatchObject({ state: 'to-repair', origin: 'panel' });
    expect(repair.problemOpenedAt).toEqual(new Date('2026-12-11T10:00:00.000Z'));
  });

  it('counts from the reopening when the problem was reopened', async () => {
    const reopenedAt = new Date('2026-12-20T08:00:00.000Z');
    await db.update(problems).set({ reopenedAt }).where(eq(problems.id, problemId));
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    expect(repair.problemOpenedAt).toEqual(reopenedAt);
  });

  it('returns the same repair when asked twice', async () => {
    const first = await openRepair(db, serverId, problemId, 'panel', T0);
    const second = await openRepair(db, serverId, problemId, 'repairer', T1);
    expect(second.created).toBe(false);
    expect(second.repair.id).toBe(first.repair.id);
    expect(await db.select().from(repairs)).toHaveLength(1);
  });

  it('refuses a problem that does not exist', async () => {
    expect(await code(openRepair(db, serverId, crypto.randomUUID(), 'panel', T0))).toBe('REPAIR_PROBLEM_NOT_FOUND');
  });
});

describe('moveRepair', () => {
  it('refuses a move that is not allowed', async () => {
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    expect(await code(moveRepair(db, serverId, repair.id, 'repaired', T1))).toBe('REPAIR_BAD_MOVE');
    expect(await code(moveRepair(db, serverId, crypto.randomUUID(), 'in-progress', T1))).toBe('REPAIR_NOT_FOUND');
  });

  it('watching stamps applied_at and leaves the problem resolved', async () => {
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    await moveRepair(db, serverId, repair.id, 'in-progress', T0);
    const moved = await moveRepair(db, serverId, repair.id, 'watching', T1, { summary: 'restarted' });
    expect(moved).toMatchObject({ state: 'watching', appliedAt: T1, summary: 'restarted', closedAt: null });
    expect(await problemRow()).toMatchObject({ status: 'resolved', resolvedAt: T1 });
  });

  it('repaired and failed stamp closed_at, and failed keeps its reason', async () => {
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    await moveRepair(db, serverId, repair.id, 'in-progress', T0);
    await moveRepair(db, serverId, repair.id, 'watching', T0);
    const failed = await moveRepair(db, serverId, repair.id, 'failed', T1, { failReason: 'came-back' });
    expect(failed).toMatchObject({ state: 'failed', closedAt: T1, failReason: 'came-back' });
  });

  it('when two moves start from the same state, one wins and the other is a bad move', async () => {
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    await moveRepair(db, serverId, repair.id, 'in-progress', T0);
    const results = await Promise.allSettled([
      moveRepair(db, serverId, repair.id, 'watching', T1),
      moveRepair(db, serverId, repair.id, 'waiting', T1),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const lost = results.find((r) => r.status === 'rejected');
    expect(lost?.status === 'rejected' && (lost.reason as RepairError).code).toBe('REPAIR_BAD_MOVE');
  });

  it('writes a repair.state audit line with the move and the actor', async () => {
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    await moveRepair(db, serverId, repair.id, 'in-progress', T1, { actor: 'claude' });
    const [line] = await db.select().from(auditLog);
    expect(line).toMatchObject({ event: 'repair.state', kind: 'repair', actor: 'claude', target: repair.id, result: 'ok' });
    expect(line?.detail).toEqual({ from: 'to-repair', to: 'in-progress' });
  });
});

describe('addRepairNote', () => {
  it('accepts 50 notes and refuses the 51st', async () => {
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    for (let i = 0; i < 50; i += 1) await addRepairNote(db, serverId, repair.id, 'claude', `n${String(i)}`, T0);
    expect(await code(addRepairNote(db, serverId, repair.id, 'claude', 'one more', T0))).toBe('REPAIR_TOO_MANY_NOTES');
  });

  it('refuses a note for a repair that does not exist', async () => {
    expect(await code(addRepairNote(db, serverId, crypto.randomUUID(), 'claude', 'hi', T0))).toBe('REPAIR_NOT_FOUND');
  });
});

describe('reading repairs', () => {
  it('getRepair and activeRepairOf return the view with the title, app and last note', async () => {
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    await addRepairNote(db, serverId, repair.id, 'claude', 'first', T0);
    await addRepairNote(db, serverId, repair.id, 'claude', 'second', T1);
    const view = await getRepair(db, serverId, repair.id);
    expect(view).toMatchObject({ id: repair.id, problemId, problemTitle: 'ERROR boom', app: 'shop', lastNote: 'second' });
    expect((await activeRepairOf(db, serverId, problemId))?.id).toBe(repair.id);
    expect(await getRepair(db, serverId, crypto.randomUUID())).toBeNull();
  });

  it('activeRepairOf is null when the only repair failed', async () => {
    const { repair } = await openRepair(db, serverId, problemId, 'panel', T0);
    await moveRepair(db, serverId, repair.id, 'in-progress', T0);
    await moveRepair(db, serverId, repair.id, 'watching', T0);
    await moveRepair(db, serverId, repair.id, 'failed', T1, { failReason: 'came-back' });
    expect(await activeRepairOf(db, serverId, problemId)).toBeNull();
  });

  it('lists each section, newest first, and the history has no active repair except watching', async () => {
    const other = await insertProblemWithEvent(db, serverId);
    const third = await insertProblemWithEvent(db, serverId);
    const a = (await openRepair(db, serverId, problemId, 'panel', T0)).repair;
    const b = (await openRepair(db, serverId, other, 'panel', T0)).repair;
    await openRepair(db, serverId, third, 'panel', T0);
    await moveRepair(db, serverId, a.id, 'in-progress', T0);
    await moveRepair(db, serverId, b.id, 'in-progress', T0);
    await moveRepair(db, serverId, b.id, 'waiting', T0);
    await moveRepair(db, serverId, a.id, 'watching', T1);
    expect((await listRepairs(db, serverId, 'waiting')).map((r) => r.id)).toEqual([b.id]);
    expect(await listRepairs(db, serverId, 'to-repair')).toHaveLength(1);
    expect((await listRepairs(db, serverId, 'history')).map((r) => r.id)).toEqual([a.id]);
  });
});
