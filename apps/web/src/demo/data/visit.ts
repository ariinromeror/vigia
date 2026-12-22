import type { VisitRecap } from '@vigia/shared';
import { demoBackups } from './backups.ts';
import { HOUR_MS, MINUTE_MS, isoAt } from './time.ts';

/**
 * "While you were away" in the demo: a gap of at least 8 hours that always holds the last backup, so the
 * summary tells the same story as the timeline (one outage, one new problem) and the backups screen.
 * The crash of `sample-app` is a test app and does not count.
 */
export function demoVisit(now: number): VisitRecap {
  const lastRun = demoBackups('healthy', now).lastRun;
  const backupStart = lastRun ? Date.parse(lastRun.startedAt) : now;
  const from = Math.min(now - 8 * HOUR_MS, backupStart - 30 * MINUTE_MS);
  return {
    from: isoAt(from),
    to: isoAt(now),
    downs: 0,
    outages: 1,
    problems: 1,
    backupsOk: 1,
    backupsLocal: 0,
    backupsFailed: 0,
    repaired: 1,
    cameBack: 0,
  };
}
