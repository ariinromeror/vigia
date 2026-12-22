import { z } from 'zod';

export const ALERT_RULE_IDS = [
  'power-loss',
  'battery-low',
  'app-down',
  'web-slow',
  'problem-new',
  'memory-high',
  'disk-high',
  'temp-high',
  'gatekeeper-silent',
  'panel-heavy',
  'expiry',
  'updates',
  'trends',
  'panel-login',
  'login-failed',
  'ssh-login',
  'ssh-failed',
  'new-device',
  'tailscale-device',
  'action-done',
  'backup-failed',
  'backup-late',
  'restore-due',
  'repair-back',
  'repair-proposed',
] as const;
export type AlertRuleId = (typeof ALERT_RULE_IDS)[number];

export type AlertSection = 'power' | 'apps' | 'server' | 'system' | 'security';
export type AlertLevel = 'critical' | 'warning' | 'info';

export interface RuleDef {
  section: AlertSection;
  level: AlertLevel;
  defaultEnabled: boolean;
  params: z.ZodObject;
  defaults: Record<string, number>;
}

const int = (min: number, max: number) => z.number().int().min(min).max(max);
const pct = () => int(1, 100);
const minutes = () => int(1, 1440);
const times = () => int(1, 100);
// 0 means "no silence"; the longest default is 7 days (trends).
const silenceMin = () => int(0, 10080);

const shape = {
  silenceMin,
  limitPct: pct,
  pct,
  limitC: () => int(40, 110),
  limitMb: () => int(1, 65536),
  forMin: minutes,
  windowMin: minutes,
  loopWindowMin: minutes,
  limitS: () => int(1, 120),
  limit: times,
  loopRestarts: times,
  certDays: () => int(1, 365),
  domainDays: () => int(1, 365),
  days: () => int(1, 365),
  hours: () => int(1, 720),
};

/** Builds the strict zod object and the defaults from one list of defaults. */
function rule(
  section: AlertSection,
  level: AlertLevel,
  defaultEnabled: boolean,
  defaults: Record<string, number>,
): RuleDef {
  const fields: Record<string, z.ZodType> = {};
  for (const key of Object.keys(defaults)) {
    // A key outside `shape` is a typo in the defaults; fail loudly at load time.
    const make = (shape as Record<string, (() => z.ZodType) | undefined>)[key];
    if (!make) throw new Error(`rules: no schema for param ${key}`);
    fields[key] = make();
  }
  return { section, level, defaultEnabled, params: z.strictObject(fields), defaults };
}

export const RULES: Record<AlertRuleId, RuleDef> = {
  'power-loss': rule('power', 'critical', true, { silenceMin: 30 }),
  'battery-low': rule('power', 'warning', true, { limitPct: 20, silenceMin: 15 }),
  'app-down': rule('apps', 'critical', true, {
    loopRestarts: 3,
    loopWindowMin: 10,
    silenceMin: 30,
  }),
  'web-slow': rule('apps', 'warning', true, { limitS: 3, limit: 5, silenceMin: 60 }),
  'problem-new': rule('apps', 'warning', true, { silenceMin: 60 }),
  'memory-high': rule('server', 'warning', true, { limitPct: 90, forMin: 5, silenceMin: 30 }),
  'disk-high': rule('server', 'warning', true, { limitPct: 85, silenceMin: 360 }),
  'temp-high': rule('server', 'warning', true, { limitC: 80, forMin: 2, silenceMin: 30 }),
  'gatekeeper-silent': rule('system', 'critical', true, { forMin: 2, silenceMin: 30 }),
  'panel-heavy': rule('system', 'warning', true, { limitMb: 500, forMin: 10, silenceMin: 360 }),
  expiry: rule('system', 'warning', true, { certDays: 14, domainDays: 30, silenceMin: 1440 }),
  updates: rule('system', 'warning', true, { days: 3, silenceMin: 1440 }),
  trends: rule('system', 'warning', true, { pct: 30, silenceMin: 10080 }),
  'panel-login': rule('security', 'info', true, { silenceMin: 0 }),
  'login-failed': rule('security', 'critical', true, { limit: 5, windowMin: 10, silenceMin: 1440 }),
  'ssh-login': rule('security', 'info', true, { silenceMin: 0 }),
  'ssh-failed': rule('security', 'critical', true, { limit: 5, windowMin: 10, silenceMin: 1440 }),
  'new-device': rule('security', 'critical', true, { silenceMin: 0 }),
  'tailscale-device': rule('security', 'critical', true, { silenceMin: 0 }),
  'action-done': rule('security', 'info', true, { silenceMin: 30 }),
  // One notice per failed run: the watch only looks at recent runs and the silence outlasts that window.
  'backup-failed': rule('system', 'warning', true, { silenceMin: 10080 }),
  'backup-late': rule('system', 'warning', true, { hours: 26, silenceMin: 1440 }),
  'restore-due': rule('system', 'info', true, { days: 35, silenceMin: 10080 }),
  // No parameters: one notice per event, and the subject already tells them apart.
  'repair-back': rule('apps', 'warning', true, {}),
  'repair-proposed': rule('apps', 'info', true, {}),
};

export const AlertRuleIdSchema = z.enum(ALERT_RULE_IDS);
