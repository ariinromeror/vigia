const DAY_MS = 86_400_000;

function parts(at: Date, timeZone: string): Record<string, number> {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  const out: Record<string, number> = {};
  for (const p of fmt.formatToParts(at)) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return out;
}

/** Milliseconds the zone is ahead of UTC at that instant. */
function offsetMs(at: Date, timeZone: string): number {
  const p = parts(at, timeZone);
  const asUtc = Date.UTC(p.year ?? 0, (p.month ?? 1) - 1, p.day ?? 1, p.hour, p.minute, p.second);
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** The instant when the wall clock of `timeZone` reads `hour:00` on the given calendar day. */
function wallClockToInstant(y: number, m: number, d: number, hour: number, timeZone: string): Date {
  const guess = Date.UTC(y, m - 1, d, hour);
  const first = guess - offsetMs(new Date(guess), timeZone);
  // The offset can differ at the corrected instant (daylight saving), so it is read again.
  return new Date(guess - offsetMs(new Date(first), timeZone));
}

/** When the nightly backup runs next: the coming `hour:00` in the server's time zone. */
export function nextBackupAt(now: Date, hour = 4, timeZone: string): Date {
  const p = parts(now, timeZone);
  const today = wallClockToInstant(p.year ?? 0, p.month ?? 1, p.day ?? 1, hour, timeZone);
  if (today.getTime() > now.getTime()) return today;
  const tomorrow = new Date(Date.UTC(p.year ?? 0, (p.month ?? 1) - 1, p.day ?? 1) + DAY_MS);
  return wallClockToInstant(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate(), hour, timeZone);
}
