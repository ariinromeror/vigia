import type { CheckStatus } from '../checks.ts';
import type { AppInfo, HostStatus } from '../metrics.ts';
import type { TrafficLightReason } from './types.ts';

export const HOST_MAX_AGE_S = 30;
export const DISK_CRITICAL_PCT = 95;
export const DISK_HIGH_PCT = 85;
export const MEMORY_HIGH_PCT = 90;
export const SWAP_HIGH_PCT = 50;
export const TEMP_HIGH_C = 85;

export type RuleInput = {
  host: HostStatus | null;
  hostAgeS: number | null;
  apps: AppInfo[];
  checks: { name: string; status: CheckStatus; since: string }[];
  internetDownSince: string | null;
};

type Rule = (input: RuleInput) => TrafficLightReason[];

const pct = (used: number, total: number) => (total > 0 ? (used / total) * 100 : 0);

function hostOf(input: RuleInput): HostStatus | null {
  const stale = input.hostAgeS === null || input.hostAgeS > HOST_MAX_AGE_S;
  return stale ? null : input.host;
}

const gatekeeperSilent: Rule = (i) => (hostOf(i) ? [] : [{ code: 'gatekeeper-silent' }]);

const checkDown: Rule = (i) =>
  i.checks
    .filter((c) => c.status === 'down')
    .map((c) => ({ code: 'check-down', subject: c.name, since: c.since }));

const appStopped: Rule = (i) =>
  i.apps
    .filter((a) => a.manageable && (a.state === 'exited' || a.state === 'dead'))
    .map((a) => ({ code: 'app-stopped', subject: a.name }));

const appUnhealthy: Rule = (i) =>
  i.apps.filter((a) => a.health === 'unhealthy').map((a) => ({ code: 'app-unhealthy', subject: a.name }));

const diskCritical: Rule = (i) => {
  const h = hostOf(i);
  const value = h ? pct(h.diskUsedBytes, h.diskTotalBytes) : 0;
  return value >= DISK_CRITICAL_PCT ? [{ code: 'disk-critical', value: Math.round(value) }] : [];
};

const appRestarting: Rule = (i) =>
  i.apps.filter((a) => a.state === 'restarting').map((a) => ({ code: 'app-restarting', subject: a.name }));

const diskHigh: Rule = (i) => {
  const h = hostOf(i);
  const value = h ? pct(h.diskUsedBytes, h.diskTotalBytes) : 0;
  return value >= DISK_HIGH_PCT && value < DISK_CRITICAL_PCT
    ? [{ code: 'disk-high', value: Math.round(value) }]
    : [];
};

const memoryHigh: Rule = (i) => {
  const h = hostOf(i);
  const value = h ? pct(h.memUsedBytes, h.memTotalBytes) : 0;
  return value >= MEMORY_HIGH_PCT ? [{ code: 'memory-high', value: Math.round(value) }] : [];
};

const swapHigh: Rule = (i) => {
  const h = hostOf(i);
  const value = h ? pct(h.swapUsedBytes, h.swapTotalBytes) : 0;
  return value >= SWAP_HIGH_PCT ? [{ code: 'swap-high', value: Math.round(value) }] : [];
};

const tempHigh: Rule = (i) => {
  const t = hostOf(i)?.tempC;
  return t != null && t >= TEMP_HIGH_C ? [{ code: 'temp-high', value: t }] : [];
};

const onBattery: Rule = (i) => {
  const b = hostOf(i)?.battery;
  return b && !b.pluggedIn ? [{ code: 'on-battery', value: b.levelPct }] : [];
};

const smartWarning: Rule = (i) => (hostOf(i)?.smart?.ok === false ? [{ code: 'smart-warning' }] : []);

const internetDown: Rule = (i) =>
  i.internetDownSince ? [{ code: 'internet-down', since: i.internetDownSince }] : [];

/** Red rules first, then yellow; order inside each list is the report order. */
export const RED_RULES: Rule[] = [gatekeeperSilent, checkDown, appStopped, appUnhealthy, diskCritical];
export const YELLOW_RULES: Rule[] = [
  diskHigh,
  memoryHigh,
  swapHigh,
  tempHigh,
  onBattery,
  smartWarning,
  appRestarting,
  internetDown,
];
