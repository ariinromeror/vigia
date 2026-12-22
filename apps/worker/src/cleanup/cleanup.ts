import { and, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import {
  appMetricMinutes,
  checkResults,
  errorEvents,
  hostMetricMinutes,
  internetOutages,
  problems,
  repairs,
  timelineEvents,
} from '@vigia/db';
import { REPAIR_HISTORY_DAYS } from '@vigia/shared';
import type { Db } from '@vigia/db';
import { CheckError } from '../errors.ts';

const DAY_MS = 86_400_000;
const METRICS_DAYS = 365;
const CHECK_RESULTS_DAYS = 30;
const ERROR_EVENTS_DAYS = 30;
const PROBLEMS_DAYS = 365;
const TIMELINE_DAYS = 365;
/** Kinds that last a period: while ended_at is null they are still open. */
const PERIOD_KINDS = ['app-down', 'internet-outage'];

export interface CleanupOptions {
  db: Db;
  now: () => Date;
}

/** Deletes expired history and returns how many rows went away. */
export async function runCleanup({ db, now }: CleanupOptions): Promise<number> {
  const metricsCutoff = new Date(now().getTime() - METRICS_DAYS * DAY_MS);
  const resultsCutoff = new Date(now().getTime() - CHECK_RESULTS_DAYS * DAY_MS);
  const eventsCutoff = new Date(now().getTime() - ERROR_EVENTS_DAYS * DAY_MS);
  const problemsCutoff = new Date(now().getTime() - PROBLEMS_DAYS * DAY_MS);
  const timelineCutoff = new Date(now().getTime() - TIMELINE_DAYS * DAY_MS);
  const repairsCutoff = new Date(now().getTime() - REPAIR_HISTORY_DAYS * DAY_MS);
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
    const events = await db.delete(errorEvents).where(lt(errorEvents.at, eventsCutoff)).returning();
    // Deleting a problem cascades to its events and its note.
    const oldProblems = await db.delete(problems).where(lt(problems.lastSeen, problemsCutoff)).returning();
    // Deleting a repair cascades to its notes; an active one has no closed_at, so it stays.
    const oldRepairs = await db.delete(repairs).where(lt(repairs.closedAt, repairsCutoff)).returning();
    const timeline = await db
      .delete(timelineEvents)
      .where(
        and(
          sql`not (${timelineEvents.endedAt} is null and ${inArray(timelineEvents.kind, PERIOD_KINDS)})`,
          lt(sql`coalesce(${timelineEvents.endedAt}, ${timelineEvents.at})`, timelineCutoff),
        ),
      )
      .returning();
    return host.length + apps.length + outages.length + results.length + events.length + oldProblems.length + oldRepairs.length + timeline.length;
  } catch (cause) {
    throw new CheckError('check_store_failed', 'cleanup: could not delete old rows', { cause });
  }
}
