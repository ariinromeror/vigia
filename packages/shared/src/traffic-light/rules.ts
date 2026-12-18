import type { CheckStatus } from '../checks.ts';
import type { EventKind } from '../events.ts';
import type { AppInfo, HostStatus } from '../metrics.ts';
import type { TrafficLightReason } from './types.ts';

export const HOST_MAX_AGE_S = 30;
export const DISK_CRITICAL_PCT = 95;
export const DISK_HIGH_PCT = 85;
export const MEMORY_HIGH_PCT = 90;
export const SWAP_HIGH_PCT = 50;
export const TEMP_HIGH_C = 85;
export const CERT_EXPIRING_DAYS = 14;
export const DOMAIN_EXPIRING_DAYS = 30;

export type RuleInput = {
  host: HostStatus | null;
  hostAgeS: number | null;
  apps: AppInfo[];
  checks: { name: string; status: CheckStatus; since: string }[];
  internetDownSince: string | null;
  /** Every open real problem; lastSeen is the ISO time of the latest occurrence. */
  problems: { kind: EventKind; subject: string; ageS: number; lastSeen: string }[];
  /** Maintenance windows running now: scope is an app name or `all`. */
  maintenance: { scope: string; endsAt: string }[];
  /** Days left of the certificate and the domain; null when the worker has not measured yet. */
  expiry: { certDaysLeft: number | null; domainDaysLeft: number | null };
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

/** Test apps never change the light. */
const realApps = (i: RuleInput) => i.apps.filter((a) => a.card.kind !== 'test');

const appStopped: Rule = (i) =>
  realApps(i)
    .filter((a) => a.manageable && (a.state === 'exited' || a.state === 'dead'))
    .map((a) => ({ code: 'app-stopped', subject: a.name }));

const appUnhealthy: Rule = (i) =>
  realApps(i).filter((a) => a.health === 'unhealthy').map((a) => ({ code: 'app-unhealthy', subject: a.name }));

const diskCritical: Rule = (i) => {
  const h = hostOf(i);
  const value = h ? pct(h.diskUsedBytes, h.diskTotalBytes) : 0;
  return value >= DISK_CRITICAL_PCT ? [{ code: 'disk-critical', value: Math.round(value) }] : [];
};

const appRestarting: Rule = (i) =>
  realApps(i).filter((a) => a.state === 'restarting').map((a) => ({ code: 'app-restarting', subject: a.name }));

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

export const PROBLEM_CRITICAL_KINDS: readonly EventKind[] = ['oom-kill', 'disk-error', 'service-failed'];
export const PROBLEM_CRITICAL_MAX_AGE_S = 900;

const isCritical = (p: RuleInput['problems'][number]) =>
  PROBLEM_CRITICAL_KINDS.includes(p.kind) && p.ageS <= PROBLEM_CRITICAL_MAX_AGE_S;

const problemCritical: Rule = (i) =>
  i.problems
    .filter(isCritical)
    .map((p) => ({ code: 'problem-critical', subject: p.subject, since: p.lastSeen }));

const problemsOpen: Rule = (i) => {
  const count = i.problems.filter((p) => !isCritical(p)).length;
  return count > 0 ? [{ code: 'problems-open', value: count }] : [];
};

const rebootRequired: Rule = (i) => (hostOf(i)?.facts?.rebootRequired ? [{ code: 'reboot-required' }] : []);

const securityUpdates: Rule = (i) => {
  const n = hostOf(i)?.facts?.securityUpdates ?? 0;
  return n > 0 ? [{ code: 'security-updates', value: n }] : [];
};

const certExpiring: Rule = (i) => {
  const d = i.expiry.certDaysLeft;
  return d !== null && d < CERT_EXPIRING_DAYS ? [{ code: 'cert-expiring', value: d }] : [];
};

const domainExpiring: Rule = (i) => {
  const d = i.expiry.domainDaysLeft;
  return d !== null && d < DOMAIN_EXPIRING_DAYS ? [{ code: 'domain-expiring', value: d }] : [];
};

const maintenance: Rule = (i) =>
  i.maintenance.map((m) => ({ code: 'maintenance', subject: m.scope, until: m.endsAt }));

/** Red rules first, then yellow; order inside each list is the report order. */
export const RED_RULES: Rule[] = [gatekeeperSilent, checkDown, appStopped, appUnhealthy, diskCritical, problemCritical];
export const YELLOW_RULES: Rule[] = [
  diskHigh,
  memoryHigh,
  swapHigh,
  tempHigh,
  onBattery,
  smartWarning,
  appRestarting,
  internetDown,
  problemsOpen,
  rebootRequired,
  securityUpdates,
  certExpiring,
  domainExpiring,
];

/** Informative only: these reasons are listed after the others and never change the colour. */
export const INFO_RULES: Rule[] = [maintenance];
