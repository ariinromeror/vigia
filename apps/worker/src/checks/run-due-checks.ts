import { desc, eq } from 'drizzle-orm';
import { checkResults, webChecks } from '@vigia/db';
import type { Db } from '@vigia/db';
import { WebCheck } from '@vigia/shared';
import { runCheck } from './run-check.ts';
import { dueChecks } from './schedule.ts';

/** Loads the enabled checks, runs those that are due and returns how many ran. */
export async function runDueChecks(db: Db, now: () => Date): Promise<number> {
  const rows = await db.select().from(webChecks).where(eq(webChecks.enabled, true));
  const checks = rows.map((row) => WebCheck.parse(row));
  const lastRunAt = new Map<string, Date>();
  for (const check of checks) {
    const [last] = await db
      .select({ at: checkResults.at })
      .from(checkResults)
      .where(eq(checkResults.checkId, check.id))
      .orderBy(desc(checkResults.at))
      .limit(1);
    if (last) lastRunAt.set(check.id, last.at);
  }
  const due = dueChecks(checks, lastRunAt, now());
  await Promise.all(due.map((check) => runCheck({ db, check, now })));
  return due.length;
}
