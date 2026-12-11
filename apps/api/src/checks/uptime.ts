import { uptimePct } from '@vigia/shared';
import type { CheckResult, CheckStatus } from '@vigia/shared';
import { checkResults, webChecks } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, desc, eq, gte } from 'drizzle-orm';

export const DAY_MS = 86_400_000;
const DAYS = 30;

export interface UptimeSample {
  at: Date;
  status: CheckStatus;
  intervalS: number;
}

export interface UptimeDay {
  date: string;
  status: 'up' | 'down' | 'none';
  downMinutes: number;
}

export interface Uptime {
  pct24h: number | null;
  pct7d: number | null;
  pct30d: number | null;
  days: UptimeDay[];
  last: CheckResult | null;
}

const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Pure: uptime figures and the 30 daily cells (oldest first, today last, UTC). 'asleep' counts as up. */
export function buildUptime(samples: UptimeSample[], now: number): Omit<Uptime, 'last'> {
  const to = new Date(now + 1);
  const since = (days: number) => new Date(now - days * DAY_MS);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = dayKey(now - (DAYS - 1 - i) * DAY_MS);
    const ofDay = samples.filter((s) => dayKey(s.at.getTime()) === date);
    const down = ofDay.filter((s) => s.status === 'down');
    const status: UptimeDay['status'] = ofDay.length === 0 ? 'none' : down.length > 0 ? 'down' : 'up';
    const downMinutes = Math.round(down.reduce((sum, s) => sum + s.intervalS / 60, 0));
    return { date, status, downMinutes };
  });
  return {
    pct24h: uptimePct(samples, since(1), to),
    pct7d: uptimePct(samples, since(7), to),
    pct30d: uptimePct(samples, since(30), to),
    days,
  };
}

/** Results of the checks tied to an app, newest first, for the last 30 days (plus the day edge). */
export async function queryUptime(db: Db, serverId: string, appName: string, now: number): Promise<Uptime> {
  const rows = await db
    .select({
      checkId: checkResults.checkId,
      at: checkResults.at,
      status: checkResults.status,
      httpCode: checkResults.httpCode,
      durationMs: checkResults.durationMs,
      errorCode: checkResults.errorCode,
      intervalS: webChecks.intervalS,
    })
    .from(checkResults)
    .innerJoin(webChecks, eq(webChecks.id, checkResults.checkId))
    .where(
      and(
        eq(webChecks.serverId, serverId),
        eq(webChecks.appName, appName),
        gte(checkResults.at, new Date(now - DAYS * DAY_MS)),
      ),
    )
    .orderBy(desc(checkResults.at));
  const samples = rows.map((r) => ({ at: r.at, status: r.status as CheckStatus, intervalS: r.intervalS }));
  const newest = rows[0];
  const last: CheckResult | null = newest
    ? {
        checkId: newest.checkId,
        at: newest.at.toISOString(),
        status: newest.status as CheckStatus,
        httpCode: newest.httpCode,
        durationMs: newest.durationMs,
        errorCode: newest.errorCode,
      }
    : null;
  return { ...buildUptime(samples, now), last };
}
