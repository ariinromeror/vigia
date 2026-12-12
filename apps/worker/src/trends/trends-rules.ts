export type TrendMetric = 'memory' | 'cpu' | 'errors' | 'response';

/** One week of one metric: memory in MB, cpu in points, errors as a count, response in ms. */
export interface WeekValue {
  value: number;
  /** Distinct days with data in that week. */
  days: number;
}

export interface Trend {
  app: string;
  metric: TrendMetric;
  pct: number;
}

export const MIN_DAYS = 5;
const MIN_RISE: Record<TrendMetric, number> = { memory: 50, cpu: 2, errors: 0, response: 100 };
const MIN_ERRORS = 20;

/** The rise in percent (rounded) when this week is clearly worse than the one before; otherwise null. */
export function compareWeeks(metric: TrendMetric, prev: WeekValue, curr: WeekValue, pctLimit: number): number | null {
  if (prev.days < MIN_DAYS || curr.days < MIN_DAYS) return null;
  const rise = curr.value - prev.value;
  if (rise < MIN_RISE[metric] || rise <= 0) return null;
  if (metric === 'errors' && curr.value < MIN_ERRORS) return null;
  const pct = prev.value > 0 ? (rise / prev.value) * 100 : 100;
  return pct >= pctLimit ? Math.round(Math.min(pct, 1000)) : null;
}
