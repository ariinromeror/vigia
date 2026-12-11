import { and, isNotNull, lt } from 'drizzle-orm';
import { appMetricMinutes, checkResults, hostMetricMinutes, internetOutages } from '@vigia/db';
import type { Db } from '@vigia/db';
import { CheckError } from '../errors.ts';

const DAY_MS = 86_400_000;
const METRICS_DAYS = 365;
const CHECK_RESULTS_DAYS = 30;

export interface CleanupOptions {
  db: Db;
  now: () => Date;
}

/** Deletes expired history and returns how many rows went away. */
export async function runCleanup({ db, now }: CleanupOptions): Promise<number> {
  const metricsCutoff = new Date(now().getTime() - METRICS_DAYS * DAY_MS);
  const resultsCutoff = new Date(now().getTime() - CHECK_RESULTS_DAYS * DAY_MS);
  try {
    const host = await db
      .delete(hostMetricMinutes)
      .where(lt(hostMetricMinutes.minute, metricsCutoff))
      .returning();
    const apps = await db
      .delete(appMetricMinutes)
      .where(lt(appMetricMinutes.minute, metricsCutoff))
      .returning();
    const outages = await db
      .delete(internetOutages)
      .where(and(isNotNull(internetOutages.endedAt), lt(internetOutages.endedAt, metricsCutoff)))
      .returning();
    const results = await db
      .delete(checkResults)
      .where(lt(checkResults.at, resultsCutoff))
      .returning();
    return host.length + apps.length + outages.length + results.length;
  } catch (cause) {
    throw new CheckError('check_store_failed', 'cleanup: could not delete old rows', { cause });
  }
}
