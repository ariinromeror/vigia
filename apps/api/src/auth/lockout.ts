const FREE_ATTEMPTS = 5;
const MAX_LOCK_MINUTES = 60;

export function lockMinutes(failed: number): number {
  if (failed < FREE_ATTEMPTS) return 0;
  return Math.min(2 ** (failed - FREE_ATTEMPTS), MAX_LOCK_MINUTES);
}

export function nextLockState(
  failedBefore: number,
  nowMs: number,
): { failedLogins: number; lockedUntil: Date | null } {
  const failedLogins = failedBefore + 1;
  const minutes = lockMinutes(failedLogins);
  return { failedLogins, lockedUntil: minutes > 0 ? new Date(nowMs + minutes * 60_000) : null };
}

export function retryAfterSeconds(lockedUntil: Date, nowMs: number): number {
  return Math.ceil((lockedUntil.getTime() - nowMs) / 1000);
}
