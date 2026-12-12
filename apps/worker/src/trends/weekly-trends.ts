import type { Db } from '@vigia/db';
import { compareWeeks } from './trends-rules.ts';
import type { Trend, TrendMetric } from './trends-rules.ts';
import { weekStats } from './week-stats.ts';

const DAY_MS = 86_400_000;
const METRICS: TrendMetric[] = ['memory', 'cpu', 'errors', 'response'];

/** Compares the last 7 full UTC days with the 7 before, per app and metric. */
export async function weeklyTrends(db: Db, serverId: string, now: Date, pctLimit: number): Promise<Trend[]> {
  const today = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
  const [prev, curr] = await Promise.all([
    weekStats(db, serverId, new Date(today - 14 * DAY_MS), new Date(today - 7 * DAY_MS)),
    weekStats(db, serverId, new Date(today - 7 * DAY_MS), new Date(today)),
  ]);
  const trends: Trend[] = [];
  for (const [app, now7] of curr) {
    for (const metric of METRICS) {
      const before = prev.get(app)?.[metric];
      const after = now7[metric];
      const pct = before && after ? compareWeeks(metric, before, after, pctLimit) : null;
      if (pct !== null) trends.push({ app, metric, pct });
    }
  }
  return trends;
}
