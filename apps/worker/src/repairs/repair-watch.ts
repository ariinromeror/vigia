import { problems, raiseAlert, repairs, writeAudit } from '@vigia/db';
import type { Db } from '@vigia/db';
import { REPAIR_WATCH_DAYS } from '@vigia/shared';
import type { RepairState } from '@vigia/shared';
import { and, eq } from 'drizzle-orm';
import { ScheduledJobError } from '../errors.ts';

const DAY_MS = 86_400_000;
/** A failure this soon after applying the fix is the fix still settling, not the fault coming back. */
const MARGIN_MS = 2 * 60_000;

export interface RepairWatchOptions {
  db: Db;
  serverId: string;
  now: () => Date;
  log?: (message: string) => void;
}

type Closed = 'repaired' | 'failed';

/** Moves a watching repair to its end state; false when someone else moved it first. */
async function close(db: Db, serverId: string, id: string, to: Closed, now: Date): Promise<boolean> {
  const rows = await db
    .update(repairs)
    .set({ state: to, closedAt: now, updatedAt: now, ...(to === 'failed' ? { failReason: 'came-back' } : {}) })
    .where(and(eq(repairs.id, id), eq(repairs.serverId, serverId), eq(repairs.state, 'watching' satisfies RepairState)))
    .returning();
  if (rows.length === 0) return false;
  await writeAudit(
    db,
    serverId,
    {
      actor: 'vigia',
      event: 'repair.state',
      target: id,
      detail: { from: 'watching', to, ...(to === 'failed' ? { reason: 'came-back' } : {}) },
      device: null,
      result: 'ok',
    },
    now,
  ).catch((cause: unknown) => {
    console.warn(`worker: AUDIT_WRITE_FAILED (${cause instanceof Error ? cause.name : 'error'})`);
  });
  return true;
}

/**
 * Looks at every repair in `watching`: if its problem was seen again after the fix it failed,
 * and if 7 days passed from `applied_at` without that it is repaired. Counts from `applied_at`,
 * so a worker that was off still closes it on its first run.
 */
export async function runRepairWatch({ db, serverId, now, log = console.warn }: RepairWatchOptions): Promise<{ repaired: number; cameBack: number }> {
  const result = { repaired: 0, cameBack: 0 };
  try {
    const watching = await db
      .select({ repair: repairs, problem: problems })
      .from(repairs)
      .innerJoin(problems, eq(problems.id, repairs.problemId))
      .where(and(eq(repairs.serverId, serverId), eq(repairs.state, 'watching')));
    for (const { repair, problem } of watching) {
      const at = now();
      const applied = repair.appliedAt;
      if (!applied) continue;
      if (problem.lastSeen.getTime() > applied.getTime() + MARGIN_MS) {
        if (!(await close(db, serverId, repair.id, 'failed', at))) continue;
        if (problem.status === 'resolved') {
          await db
            .update(problems)
            .set({ status: 'open', reopenedAt: at, reopenCount: problem.reopenCount + 1 })
            .where(eq(problems.id, problem.id));
        }
        await raiseAlert(
          db,
          serverId,
          { rule: 'repair-back', subject: problem.id, app: problem.apps[0] ?? null, vars: {}, url: '/repairs' },
          at,
        );
        result.cameBack += 1;
      } else if (applied.getTime() + REPAIR_WATCH_DAYS * DAY_MS <= at.getTime()) {
        if (await close(db, serverId, repair.id, 'repaired', at)) result.repaired += 1;
      }
    }
    return result;
  } catch (cause) {
    const failure = new ScheduledJobError('REPAIR_WATCH_FAILED', 'repairs: could not watch the repairs', { cause });
    log(`worker: ${failure.code} (${cause instanceof Error ? cause.name : 'error'})`);
    return result;
  }
}
