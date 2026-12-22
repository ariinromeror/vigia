const MIN = 60_000;
const HOUR = 3_600_000;

/** "2 h 10 min", "45 min" or "3 h" for the scoreboard's mean time; null while nothing is repaired. */
export function formatMean(ms: number | null): { hours: number; minutes: number } | null {
  if (ms === null) return null;
  const total = Math.max(0, Math.round(ms / MIN));
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** Time left before a proposal expires: whole hours while there are 1 or more, else minutes. null = already expired. */
export function expiresIn(expiresAt: string, now: number): { unit: 'hours' | 'minutes'; value: number } | null {
  const left = new Date(expiresAt).getTime() - now;
  if (left <= 0) return null;
  if (left >= HOUR) return { unit: 'hours', value: Math.floor(left / HOUR) };
  return { unit: 'minutes', value: Math.max(1, Math.ceil(left / MIN)) };
}

/** Days still to watch after a repair was applied (7 in all), never below 0. */
export function watchDaysLeft(appliedAt: string | null, now: number, watchDays: number): number {
  if (appliedAt === null) return watchDays;
  const passed = Math.floor((now - new Date(appliedAt).getTime()) / (24 * HOUR));
  return Math.max(0, watchDays - passed);
}
