import type { CheckStatus } from '@vigia/shared';

interface SlowSample {
  status: CheckStatus;
  durationMs: number | null;
}

/** True when the last `limit` results are all `up` and slower than `limitS` seconds. Newest first. */
export function isSlowStreak(results: readonly SlowSample[], limitS: number, limit: number): boolean {
  if (results.length < limit) return false;
  return results
    .slice(0, limit)
    .every((r) => r.status === 'up' && r.durationMs !== null && r.durationMs > limitS * 1000);
}
