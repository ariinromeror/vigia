import type { Db } from '@vigia/db';
import { problemScopeWhere, problems, repairs } from '@vigia/db';
import type { VisitRecap } from '@vigia/shared';
import { and, count, eq, gte, lt, or, sql } from 'drizzle-orm';
import type { VisitGap } from './record-visit.ts';

interface CountRow extends Record<string, unknown> {
  n: number | string;
}

/**
 * Crashes in the gap that the person did not cause. A crash is theirs when the last action on
 * that app (up to a minute after it) was "stop", or happened in the 2 minutes before it.
 * Test apps never count.
 */
async function countDowns(db: Db, serverId: string, gap: VisitGap): Promise<number> {
  const result = await db.execute<CountRow>(sql`
    SELECT count(*)::int AS n FROM timeline_events d
    WHERE d.server_id = ${serverId} AND d.kind = 'app-down'
      AND d.at >= ${gap.from.toISOString()}::timestamptz AND d.at < ${gap.to.toISOString()}::timestamptz
      AND NOT EXISTS (
        SELECT 1 FROM app_cards c
        WHERE c.server_id = d.server_id AND c.app_name = d.app_name AND c.kind = 'test')
      AND NOT EXISTS (
        SELECT 1 FROM (
          SELECT a.at, a.data->>'action' AS action FROM timeline_events a
          WHERE a.server_id = d.server_id AND a.kind = 'action' AND a.app_name = d.app_name
            AND a.at <= d.at + interval '1 minute'
          ORDER BY a.at DESC LIMIT 1) last
        WHERE last.action = 'stop' OR last.at >= d.at - interval '2 minutes')
  `);
  return Number(result.rows[0]?.n ?? 0);
}

async function countOutages(db: Db, serverId: string, gap: VisitGap): Promise<number> {
  const result = await db.execute<CountRow>(sql`
    SELECT count(*)::int AS n FROM timeline_events
    WHERE server_id = ${serverId} AND kind = 'internet-outage'
      AND at >= ${gap.from.toISOString()}::timestamptz AND at < ${gap.to.toISOString()}::timestamptz
  `);
  return Number(result.rows[0]?.n ?? 0);
}

async function countProblems(db: Db, serverId: string, gap: VisitGap): Promise<number> {
  const inGap = (col: typeof problems.firstSeen | typeof problems.reopenedAt) =>
    and(gte(col, gap.from), lt(col, gap.to));
  const rows = await db
    .select({ n: count() })
    .from(problems)
    .where(
      and(
        sql`${problems.serverId} = ${serverId}`,
        problemScopeWhere('real'),
        or(inGap(problems.firstSeen), inGap(problems.reopenedAt)),
      ),
    );
  return rows[0]?.n ?? 0;
}

async function countBackups(
  db: Db,
  serverId: string,
  gap: VisitGap,
): Promise<Pick<VisitRecap, 'backupsOk' | 'backupsLocal' | 'backupsFailed'>> {
  const result = await db.execute<CountRow & { status: string }>(sql`
    SELECT status, count(*)::int AS n FROM backup_runs
    WHERE server_id = ${serverId}
      AND finished_at >= ${gap.from.toISOString()}::timestamptz AND finished_at < ${gap.to.toISOString()}::timestamptz
    GROUP BY status
  `);
  const by = (status: string) => Number(result.rows.find((r) => r.status === status)?.n ?? 0);
  return { backupsOk: by('ok'), backupsLocal: by('local_only'), backupsFailed: by('failed') };
}

/** Repairs that closed in the gap: the ones that got to `repaired` (unless a noise rule mutes the problem now) and the ones that failed because the problem came back. */
async function countRepairs(db: Db, serverId: string, gap: VisitGap): Promise<Pick<VisitRecap, 'repaired' | 'cameBack'>> {
  const closedInGap = and(gte(repairs.closedAt, gap.from), lt(repairs.closedAt, gap.to));
  const [fixed] = await db
    .select({ n: count() })
    .from(repairs)
    .innerJoin(problems, eq(problems.id, repairs.problemId))
    .where(and(eq(repairs.serverId, serverId), eq(repairs.state, 'repaired'), closedInGap, problemScopeWhere('real')));
  const [back] = await db
    .select({ n: count() })
    .from(repairs)
    .where(and(eq(repairs.serverId, serverId), eq(repairs.state, 'failed'), eq(repairs.failReason, 'came-back'), closedInGap));
  return { repaired: fixed?.n ?? 0, cameBack: back?.n ?? 0 };
}

/** What happened on the server while the person was away. Every range is `>= from` and `< to`. */
export async function readRecap(db: Db, serverId: string, gap: VisitGap): Promise<VisitRecap> {
  const [downs, outages, problemCount, backups, repaired] = await Promise.all([
    countDowns(db, serverId, gap),
    countOutages(db, serverId, gap),
    countProblems(db, serverId, gap),
    countBackups(db, serverId, gap),
    countRepairs(db, serverId, gap),
  ]);
  return {
    from: gap.from.toISOString(),
    to: gap.to.toISOString(),
    downs,
    outages,
    problems: problemCount,
    ...backups,
    ...repaired,
  };
}
