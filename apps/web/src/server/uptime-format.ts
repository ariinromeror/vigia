export interface Uptime {
  unit: 'days' | 'hours' | 'minutes';
  count: number;
}

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86_400;

/** Uptime as one whole number in the biggest unit that fits: days, then hours, then minutes. */
export function formatUptime(seconds: number): Uptime {
  if (seconds >= DAY) return { unit: 'days', count: Math.floor(seconds / DAY) };
  if (seconds >= HOUR) return { unit: 'hours', count: Math.floor(seconds / HOUR) };
  return { unit: 'minutes', count: Math.floor(seconds / MINUTE) };
}
