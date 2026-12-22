import { problems, repairNotes, repairs } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ACTIVE_REPAIR_STATES, canMove } from '@vigia/shared';
import type { RepairFailReason, RepairOrigin, RepairState } from '@vigia/shared';
import { and, count, eq, inArray } from 'drizzle-orm';
import { safeAudit } from '../audit/audit-request.ts';
import { RepairError } from './repair-errors.ts';

export type RepairRow = typeof repairs.$inferSelect;
type Tx = Db & { transaction: <T>(fn: (tx: Db) => Promise<T>) => Promise<T> };

export const MAX_NOTES_PER_REPAIR = 50;

const log = { error: (obj: object, msg: string) => void process.stderr.write(`${msg} ${JSON.stringify(obj)}\n`) };

/** Opens a repair for a problem; if one is already active, returns that one. */
export async function openRepair(
  db: Db,
  serverId: string,
  problemId: string,
  origin: RepairOrigin,
  now: Date,
): Promise<{ repair: RepairRow; created: boolean }> {
  const [problem] = await db
    .select()
    .from(problems)
    .where(and(eq(problems.id, problemId), eq(problems.serverId, serverId)));
  if (!problem) throw new RepairError('REPAIR_PROBLEM_NOT_FOUND', 'repair: the problem does not exist');
  const active = await activeRow(db, problemId);
  if (active) return { repair: active, created: false };
  try {
    const [repair] = await db
      .insert(repairs)
      .values({
        serverId,
        problemId,
        state: 'to-repair',
        origin,
        problemOpenedAt: problem.reopenedAt ?? problem.firstSeen,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!repair) throw new RepairError('REPAIR_ACTIVE_EXISTS', 'repair: the insert returned no row');
    return { repair, created: true };
  } catch (err) {
    // Another request opened it between our look and our insert: hand that one back.
    const raced = await activeRow(db, problemId);
    if (raced) return { repair: raced, created: false };
    throw err;
  }
}

function activeRow(db: Db, problemId: string): Promise<RepairRow | undefined> {
  return db
    .select()
    .from(repairs)
    .where(and(eq(repairs.problemId, problemId), inArray(repairs.state, [...ACTIVE_REPAIR_STATES])))
    .then((rows) => rows[0]);
}

export interface MoveExtra {
  summary?: string;
  failReason?: RepairFailReason;
  actor?: string;
}

/** Moves a repair to a new state; only the allowed moves work and, if two race, one gets REPAIR_BAD_MOVE. */
export async function moveRepair(
  db: Db,
  serverId: string,
  id: string,
  to: RepairState,
  now: Date,
  extra: MoveExtra = {},
): Promise<RepairRow> {
  const [row] = await db
    .select()
    .from(repairs)
    .where(and(eq(repairs.id, id), eq(repairs.serverId, serverId)));
  if (!row) throw new RepairError('REPAIR_NOT_FOUND', 'repair: it does not exist');
  const from = row.state as RepairState;
  if (!canMove(from, to)) throw new RepairError('REPAIR_BAD_MOVE', `repair: cannot go from ${from} to ${to}`);
  const moved = await (db as Tx).transaction(async (tx) => {
    const [updated] = await tx
      .update(repairs)
      .set({
        state: to,
        updatedAt: now,
        ...(to === 'watching' ? { appliedAt: now } : {}),
        ...(to === 'repaired' || to === 'failed' ? { closedAt: now } : {}),
        ...(extra.summary === undefined ? {} : { summary: extra.summary }),
        ...(extra.failReason === undefined ? {} : { failReason: extra.failReason }),
      })
      .where(and(eq(repairs.id, id), eq(repairs.serverId, serverId), eq(repairs.state, from)))
      .returning();
    if (!updated) throw new RepairError('REPAIR_BAD_MOVE', 'repair: someone moved it first');
    if (to === 'watching') {
      await tx.update(problems).set({ status: 'resolved', resolvedAt: now }).where(eq(problems.id, row.problemId));
    }
    return updated;
  });
  const reason = extra.failReason;
  await safeAudit(
    { db, serverId, now: () => now.getTime(), log },
    {
      actor: extra.actor ?? 'vigia',
      event: 'repair.state',
      target: id,
      detail: { from, to, ...(reason === undefined ? {} : { reason }) },
      device: null,
      result: 'ok',
    },
  );
  return moved;
}

/** Adds a note to a repair; 50 at most. */
export async function addRepairNote(
  db: Db,
  serverId: string,
  repairId: string,
  author: string,
  body: string,
  now: Date,
): Promise<void> {
  const [row] = await db
    .select({ id: repairs.id })
    .from(repairs)
    .where(and(eq(repairs.id, repairId), eq(repairs.serverId, serverId)));
  if (!row) throw new RepairError('REPAIR_NOT_FOUND', 'repair: it does not exist');
  const [total] = await db.select({ n: count() }).from(repairNotes).where(eq(repairNotes.repairId, repairId));
  if ((total?.n ?? 0) >= MAX_NOTES_PER_REPAIR) {
    throw new RepairError('REPAIR_TOO_MANY_NOTES', `repair: ${String(MAX_NOTES_PER_REPAIR)} notes is the most`);
  }
  await db.insert(repairNotes).values({ serverId, repairId, at: now, author, body });
}
