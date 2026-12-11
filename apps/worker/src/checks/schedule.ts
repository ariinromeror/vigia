import type { WebCheck } from '@vigia/shared';

/** Enabled checks that never ran or whose interval has passed since their last result. */
export function dueChecks(
  checks: WebCheck[],
  lastRunAtByCheck: Map<string, Date>,
  now: Date,
): WebCheck[] {
  return checks.filter((check) => {
    if (!check.enabled) return false;
    const last = lastRunAtByCheck.get(check.id);
    return last === undefined || now.getTime() - last.getTime() >= check.intervalS * 1000;
  });
}
