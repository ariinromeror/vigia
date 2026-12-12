import type { AlertInput, HostStatus } from '@vigia/shared';
import { param } from './rule-params.ts';
import type { RuleParams } from './rule-params.ts';

/** What the host evaluator remembers between samples. */
export interface HostAlertState {
  /** Last known plug state; null until the first sample with a battery. */
  pluggedIn: boolean | null;
  /** When memory went over its limit without a break; null when it is under. */
  memorySince: number | null;
  /** When the temperature went over its limit without a break; null when it is under. */
  tempSince: number | null;
}

export const newHostState = (): HostAlertState => ({ pluggedIn: null, memorySince: null, tempSince: null });

const URL = '/server';
const alert = (rule: AlertInput['rule'], vars: AlertInput['vars']): AlertInput => ({
  rule,
  subject: null,
  app: null,
  vars,
  url: URL,
});

/** Keeps the start of an over-the-limit run, or clears it when the value dips under. */
function track(since: number | null, over: boolean, nowMs: number): number | null {
  if (!over) return null;
  return since ?? nowMs;
}

const lasted = (since: number | null, forMin: number, nowMs: number): boolean =>
  since !== null && nowMs - since >= forMin * 60_000;

/** Turns one host sample into notices. Pure: the caller keeps the returned state. */
export function evaluateHost(
  state: HostAlertState,
  host: HostStatus,
  rules: RuleParams,
  now: Date,
): { state: HostAlertState; alerts: AlertInput[] } {
  const nowMs = now.getTime();
  const alerts: AlertInput[] = [];
  const { battery } = host;

  // Unplugged on the very first sample also counts: the server really is on battery.
  if (battery && !battery.pluggedIn) {
    alerts.push(alert('power-loss', {}));
    if (battery.levelPct < param(rules, 'battery-low', 'limitPct')) {
      alerts.push(alert('battery-low', { pct: Math.round(battery.levelPct) }));
    }
  }

  const memPct = host.memTotalBytes > 0 ? (host.memUsedBytes / host.memTotalBytes) * 100 : 0;
  const memorySince = track(state.memorySince, memPct >= param(rules, 'memory-high', 'limitPct'), nowMs);
  if (lasted(memorySince, param(rules, 'memory-high', 'forMin'), nowMs)) {
    alerts.push(alert('memory-high', { pct: Math.round(memPct) }));
  }

  const diskPct = host.diskTotalBytes > 0 ? (host.diskUsedBytes / host.diskTotalBytes) * 100 : 0;
  if (diskPct >= param(rules, 'disk-high', 'limitPct')) {
    alerts.push(alert('disk-high', { pct: Math.round(diskPct) }));
  }

  const hot = host.tempC !== null && host.tempC >= param(rules, 'temp-high', 'limitC');
  const tempSince = track(state.tempSince, hot, nowMs);
  if (host.tempC !== null && lasted(tempSince, param(rules, 'temp-high', 'forMin'), nowMs)) {
    alerts.push(alert('temp-high', { temp: Math.round(host.tempC) }));
  }

  return {
    state: { pluggedIn: battery ? battery.pluggedIn : state.pluggedIn, memorySince, tempSince },
    alerts,
  };
}
