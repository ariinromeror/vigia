import { backupRuns, hostMetricMinutes, noiseRules, problems, repairs, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ACTIVE_REPAIR_STATES } from '@vigia/shared';
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, max, or, sql } from 'drizzle-orm';

export interface WeekData {
  problems: { id: string; title: string; app: string | null; count: number; reopenCount: number }[];
  downs: { app: string; n: number }[];
  backups: { status: string; n: number }[];
  muted: { reason: string; subject: string; n: number }[];
  peaks: { day: string; mem: number; disk: number; temp: number | null }[];
  repairs: { problemId: string; title: string; state: string }[];
}

const DAY_MS = 86_400_000;

/** What happened in the last 7 days, read from the database. Test and startup problems never count. */
export async function loadWeekData(db: Db, serverId: string, now: Date): Promise<WeekData> {
  const since = new Date(now.getTime() - 7 * DAY_MS);
  const real = await db
    .select()
    .from(problems)
    .where(
      and(
        eq(problems.serverId, serverId),
        eq(problems.isTest, false),
        eq(problems.startupOnly, false),
        isNull(problems.mutedBy),
        or(gte(problems.firstSeen, since), gte(problems.reopenedAt, since)),
      ),
    )
    .orderBy(desc(problems.lastSeen))
    .limit(50);
  const downs = await db
    .select({ app: timelineEvents.appName, n: count() })
    .from(timelineEvents)
    .where(and(eq(timelineEvents.serverId, serverId), eq(timelineEvents.kind, 'app-down'), isNotNull(timelineEvents.appName), gte(timelineEvents.at, since)))
    .groupBy(timelineEvents.appName)
    .orderBy(desc(count()));
  const backups = await db
    .select({ status: backupRuns.status, n: count() })
    .from(backupRuns)
    .where(and(eq(backupRuns.serverId, serverId), gte(backupRuns.startedAt, since)))
    .groupBy(backupRuns.status);
  const muted = await db
    .select({ reason: noiseRules.reason, subject: noiseRules.subject, n: count() })
    .from(problems)
    .innerJoin(noiseRules, eq(noiseRules.id, problems.mutedBy))
    .where(and(eq(problems.serverId, serverId), gte(problems.lastSeen, since)))
    .groupBy(noiseRules.id, noiseRules.reason, noiseRules.subject);
  const day = sql<string>`to_char(${hostMetricMinutes.minute} at time zone 'UTC', 'YYYY-MM-DD')`;
  const peaks = await db
    .select({ day, mem: max(hostMetricMinutes.memUsedAvg), disk: max(hostMetricMinutes.diskUsed), temp: max(hostMetricMinutes.tempMax) })
    .from(hostMetricMinutes)
    .where(and(eq(hostMetricMinutes.serverId, serverId), gte(hostMetricMinutes.minute, since)))
    .groupBy(day)
    .orderBy(day);
  const active = await db
    .select({ problemId: repairs.problemId, title: problems.title, state: repairs.state })
    .from(repairs)
    .innerJoin(problems, eq(problems.id, repairs.problemId))
    .where(and(eq(repairs.serverId, serverId), inArray(repairs.state, [...ACTIVE_REPAIR_STATES])));
  return {
    problems: real.map((p) => ({ id: p.id, title: p.title, app: p.apps[0] ?? null, count: p.count, reopenCount: p.reopenCount })),
    downs: downs.flatMap((d) => (d.app === null ? [] : [{ app: d.app, n: d.n }])),
    backups,
    muted,
    peaks: peaks.map((p) => ({ day: p.day, mem: p.mem ?? 0, disk: p.disk ?? 0, temp: p.temp })),
    repairs: active,
  };
}
