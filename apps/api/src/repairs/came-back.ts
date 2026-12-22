import { repairs } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, eq, inArray } from 'drizzle-orm';
import type { ProblemRef } from '../problems/grouping/apply-groups.ts';
import { RepairError } from './repair-errors.ts';
import { moveRepair } from './repair-store.ts';

/**
 * Of the problems a batch just reopened, the ones whose repair was in `watching`: that repair
 * fails with `came-back` and the problems come back so the batch sends one notice, not two.
 */
export async function repairsCameBack(
  db: Db,
  serverId: string,
  reopened: ProblemRef[],
  now: Date,
): Promise<ProblemRef[]> {
  if (reopened.length === 0) return [];
  const watching = await db
    .select({ id: repairs.id, problemId: repairs.problemId })
    .from(repairs)
    .where(
      and(
        eq(repairs.serverId, serverId),
        eq(repairs.state, 'watching'),
        inArray(
          repairs.problemId,
          reopened.map((p) => p.id),
        ),
      ),
    );
  const back: ProblemRef[] = [];
  for (const row of watching) {
    try {
      await moveRepair(db, serverId, row.id, 'failed', now, { failReason: 'came-back' });
    } catch (err) {
      // The worker got there first and already sent its own notice for this one.
      if (err instanceof RepairError && err.code === 'REPAIR_BAD_MOVE') continue;
      throw err;
    }
    const ref = reopened.find((p) => p.id === row.problemId);
    if (ref) back.push(ref);
  }
  return back;
}
