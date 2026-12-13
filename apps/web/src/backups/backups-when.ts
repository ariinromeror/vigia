import type { BackupRun } from '@vigia/shared';
import { formatClock, formatDay } from '../settings/format-ago.ts';

const DAY_MS = 86_400_000;
const LAST_NIGHT_HOUR = 6;

const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Whole calendar days from `iso` to `now`: 0 is today, 1 is yesterday, -1 is tomorrow. */
export function daysAgo(iso: string, now: number): number {
  return Math.round(
    (midnight(new Date(now)).getTime() - midnight(new Date(iso)).getTime()) / DAY_MS,
  );
}

/** "04:00" in 24 h local time. */
export const clock = (iso: string, language: string) => formatClock(new Date(iso), language);

/** "hoy", "ayer", "mañana" or, further away, "2 nov". */
export function dayWord(iso: string, language: string, now: number): string {
  const diff = daysAgo(iso, now);
  if (Math.abs(diff) > 1) return formatDay(iso, language);
  return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(-diff, 'day');
}

/** "hoy, 04:00". */
export const whenLabel = (iso: string, language: string, now: number) =>
  `${dayWord(iso, language, now)}, ${clock(iso, language)}`;

/** The next run is a night run (before 06:00) within the next 24 hours. */
export function isTonight(iso: string, now: number): boolean {
  const ahead = new Date(iso).getTime() - now;
  return new Date(iso).getHours() < LAST_NIGHT_HOUR && ahead > 0 && ahead <= DAY_MS;
}

/** How long the run took, in whole minutes (at least 1). */
export function runMinutes(run: BackupRun): number {
  const ms = new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime();
  return Math.max(1, Math.round(ms / 60_000));
}
