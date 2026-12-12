import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { appMetricMinutes, checkResults, errorEvents, webChecks } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { TrendMetric, WeekValue } from './trends-rules.ts';

export type WeekStats = Map<string, Partial<Record<TrendMetric, WeekValue>>>;

const MB = 1024 * 1024;
const dayOf = (col: unknown) => sql<string>`count(distinct date_trunc('day', ${col}))`;

function put(stats: WeekStats, app: string, metric: TrendMetric, value: WeekValue): void {
  stats.set(app, { ...stats.get(app), [metric]: value });
}

/** Averages (memory, cpu, response) and the error count of every app between from (included) and to (excluded). */
export async function weekStats(db: Db, serverId: string, from: Date, to: Date): Promise<WeekStats> {
  const stats: WeekStats = new Map();
  const m = appMetricMinutes;
  const metrics = await db
    .select({ app: m.appName, mem: sql<string>`avg(${m.memAvg})`, cpu: sql<string>`avg(${m.cpuAvg})`, days: dayOf(m.minute) })
    .from(m)
    .where(and(eq(m.serverId, serverId), gte(m.minute, from), lt(m.minute, to)))
    .groupBy(m.appName);
  for (const r of metrics) {
    put(stats, r.app, 'memory', { value: Number(r.mem) / MB, days: Number(r.days) });
    put(stats, r.app, 'cpu', { value: Number(r.cpu), days: Number(r.days) });
    // Errors are counted in `errors` below; a quiet app still has days of data to compare.
    put(stats, r.app, 'errors', { value: 0, days: Number(r.days) });
  }
  const e = errorEvents;
  const errors = await db
    .select({ app: e.appName, n: sql<string>`count(*)` })
    .from(e)
    .where(and(eq(e.serverId, serverId), gte(e.at, from), lt(e.at, to)))
    .groupBy(e.appName);
  for (const r of errors) {
    const known = r.app ? stats.get(r.app)?.errors : undefined;
    if (r.app && known) put(stats, r.app, 'errors', { value: Number(r.n), days: known.days });
  }
  const c = checkResults;
  const response = await db
    .select({ app: webChecks.appName, ms: sql<string | null>`avg(${c.durationMs})`, days: dayOf(c.at) })
    .from(c)
    .innerJoin(webChecks, eq(webChecks.id, c.checkId))
    .where(and(eq(webChecks.serverId, serverId), gte(c.at, from), lt(c.at, to)))
    .groupBy(webChecks.appName);
  for (const r of response) {
    if (r.app && r.ms !== null) put(stats, r.app, 'response', { value: Number(r.ms), days: Number(r.days) });
  }
  return stats;
}
