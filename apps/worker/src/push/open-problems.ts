import { and, count, eq } from 'drizzle-orm';
import { problems, problemScopeWhere } from '@vigia/db';
import type { Db } from '@vigia/db';

/** Real open problems of a server: the same ones the traffic light and the list count. */
export async function countOpenProblems(db: Db, serverId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(problems)
    .where(and(eq(problems.serverId, serverId), eq(problems.status, 'open'), problemScopeWhere('real')));
  return row?.total ?? 0;
}
