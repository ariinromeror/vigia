import { problemScopeWhere, problems, repairs } from '@vigia/db';
import type { Db } from '@vigia/db';
import { SCOREBOARD_DAYS } from '@vigia/shared';
import type { Scoreboard } from '@vigia/shared';
import { and, count, eq, gte, or, sql } from 'drizzle-orm';

const DAY_MS = 86_400_000;

/**
 * The last 30 days in three numbers. Found: real problems opened or reopened (no test, no startup, nothing a
 * noise rule muted). Repaired: repairs that got to `repaired`, unless their problem is muted now. Mean time:
 * from the problem opening to the fix being applied, so the 7 days of watching are left out.
 */
export async function readScoreboard(db: Db, serverId: string, now: Date): Promise<Scoreboard> {
  const since = new Date(now.getTime() - SCOREBOARD_DAYS * DAY_MS);
  const [found] = await db
    .select({ n: count() })
    .from(problems)
    .where(
      and(
        eq(problems.serverId, serverId),
        problemScopeWhere('real'),
        or(gte(problems.firstSeen, since), gte(problems.reopenedAt, since)),
      ),
    );
  const [done] = await db
    .select({
      n: count(),
      meanMs: sql<string | null>`avg(extract(epoch from (${repairs.appliedAt} - ${repairs.problemOpenedAt})) * 1000)`,
    })
    .from(repairs)
    .innerJoin(problems, eq(problems.id, repairs.problemId))
    .where(
      and(
        eq(repairs.serverId, serverId),
        eq(repairs.state, 'repaired'),
        gte(repairs.closedAt, since),
        problemScopeWhere('real'),
      ),
    );
  const repaired = done?.n ?? 0;
  return {
    found: found?.n ?? 0,
    repaired,
    meanMs: repaired === 0 || done?.meanMs == null ? null : Math.round(Number(done.meanMs)),
  };
}
