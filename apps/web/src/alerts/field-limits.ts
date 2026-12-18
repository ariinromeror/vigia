/** Allowed range of each rule number; same limits as RULES in packages/shared (field-limits.test.ts checks it). */
export const LIMITS: Record<string, readonly [min: number, max: number]> = {
  silenceMin: [0, 10080],
  limitPct: [1, 100],
  pct: [1, 100],
  limitC: [40, 110],
  limitMb: [1, 65536],
  forMin: [1, 1440],
  windowMin: [1, 1440],
  loopWindowMin: [1, 1440],
  limitS: [1, 120],
  limit: [1, 100],
  loopRestarts: [1, 100],
  certDays: [1, 365],
  domainDays: [1, 365],
  days: [1, 365],
  hours: [1, 720],
};

export interface LimitError {
  min: number;
  max: number;
}

/** null when `text` is a whole number inside the limits of `key`; otherwise the limits to show. */
export function checkNumber(key: string, text: string): LimitError | null {
  const limits = LIMITS[key];
  if (!limits) throw new Error(`field-limits: no limits for param ${key}`);
  const [min, max] = limits;
  const value = /^\d+$/.test(text.trim()) ? Number(text) : Number.NaN;
  return value >= min && value <= max ? null : { min, max };
}

/** The limits of `key`, or null for a name the screen does not know (e.g. from a newer API). */
export function limitsOf(key: string): LimitError | null {
  const limits = LIMITS[key];
  return limits ? { min: limits[0], max: limits[1] } : null;
}
