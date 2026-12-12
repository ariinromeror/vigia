import { problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { ProblemStatus } from '@vigia/shared';
import { and, eq } from 'drizzle-orm';

/** Sets a problem's status: resolved stamps resolvedAt, open clears it, ignored leaves it. */
export async function setProblemStatus(
  db: Db,
  serverId: string,
  id: string,
  status: ProblemStatus,
  now: Date,
): Promise<boolean> {
  const resolvedAt = status === 'resolved' ? now : status === 'open' ? null : undefined;
  const rows = await db
    .update(problems)
    .set({ status, ...(resolvedAt === undefined ? {} : { resolvedAt }) })
    .where(and(eq(problems.id, id), eq(problems.serverId, serverId)))
    .returning();
  return rows.length > 0;
}
