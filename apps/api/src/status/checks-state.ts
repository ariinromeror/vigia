import { checkResults, internetOutages, webChecks } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { CheckStatus } from '@vigia/shared';
import { and, desc, eq, isNull } from 'drizzle-orm';

// Enough history to find where a streak began without reading a whole table.
const STREAK_LOOKBACK = 1000;

export interface CheckState {
  name: string;
  appName: string | null;
  status: CheckStatus;
  /** ISO instant of the first result of the current streak with this status. */
  since: string;
}

/** For each enabled check with results: its latest status and when that status began. */
export async function queryChecksState(db: Db, serverId: string): Promise<CheckState[]> {
  const checks = await db
    .select({ id: webChecks.id, name: webChecks.name, appName: webChecks.appName })
    .from(webChecks)
    .where(and(eq(webChecks.serverId, serverId), eq(webChecks.enabled, true)));
  const states: CheckState[] = [];
  for (const check of checks) {
    const rows = await db
      .select({ at: checkResults.at, status: checkResults.status })
      .from(checkResults)
      .where(eq(checkResults.checkId, check.id))
      .orderBy(desc(checkResults.at))
      .limit(STREAK_LOOKBACK);
    const newest = rows[0];
    if (!newest) continue;
    let since = newest.at;
    for (const row of rows) {
      if (row.status !== newest.status) break;
      since = row.at;
    }
    states.push({ name: check.name, appName: check.appName, status: newest.status as CheckStatus, since: since.toISOString() });
  }
  return states;
}

/** ISO start of the outage still open for this server, or null. */
export async function queryOpenOutageStart(db: Db, serverId: string): Promise<string | null> {
  const [open] = await db
    .select({ startedAt: internetOutages.startedAt })
    .from(internetOutages)
    .where(and(eq(internetOutages.serverId, serverId), isNull(internetOutages.endedAt)))
    .orderBy(desc(internetOutages.startedAt))
    .limit(1);
  return open ? open.startedAt.toISOString() : null;
}
