export const GB = 1024 ** 3;
export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

/** An epoch in milliseconds as the ISO text the API sends. */
export const isoAt = (ms: number): string => new Date(ms).toISOString();

export const hoursAgo = (now: number, hours: number): string => isoAt(now - hours * HOUR_MS);
export const daysAgo = (now: number, days: number): string => isoAt(now - days * DAY_MS);
