import type { CheckKind, CheckStatus } from './checks.ts';

export interface RawProbe {
  httpCode: number | null;
  durationMs: number;
  timedOut: boolean;
  error: string | null;
}

/** A Render service that answers slowly is waking up (ADR 0004). */
const ASLEEP_AFTER_MS = 10_000;

export function classifyResult(kind: CheckKind, r: RawProbe): CheckStatus {
  if (r.timedOut || r.error !== null || r.httpCode === null || r.httpCode >= 400) return 'down';
  if (kind === 'render' && r.durationMs >= ASLEEP_AFTER_MS) return 'asleep';
  return 'up';
}

/** Share of results in [from, to) that are up or asleep, 0-100; null without data. */
export function uptimePct(
  results: { at: Date; status: CheckStatus }[],
  from: Date,
  to: Date,
): number | null {
  const inRange = results.filter((r) => r.at >= from && r.at < to);
  if (inRange.length === 0) return null;
  const alive = inRange.filter((r) => r.status !== 'down').length;
  return (alive / inRange.length) * 100;
}
