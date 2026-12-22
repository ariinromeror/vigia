import type { AlertRuleConfig } from '@vigia/shared';

/** Every rule on, with the default values of the shared rule list (kept in the same order). */
const DEFAULTS: [AlertRuleConfig['id'], Record<string, number>][] = [
  ['power-loss', { silenceMin: 30 }],
  ['battery-low', { limitPct: 20, silenceMin: 15 }],
  ['app-down', { loopRestarts: 3, loopWindowMin: 10, silenceMin: 30 }],
  ['web-slow', { limitS: 3, limit: 5, silenceMin: 60 }],
  ['problem-new', { silenceMin: 60 }],
  ['memory-high', { limitPct: 90, forMin: 5, silenceMin: 30 }],
  ['disk-high', { limitPct: 85, silenceMin: 360 }],
  ['temp-high', { limitC: 80, forMin: 2, silenceMin: 30 }],
  ['gatekeeper-silent', { forMin: 2, silenceMin: 30 }],
  ['panel-heavy', { limitMb: 500, forMin: 10, silenceMin: 360 }],
  ['expiry', { certDays: 14, domainDays: 30, silenceMin: 1440 }],
  ['updates', { days: 3, silenceMin: 1440 }],
  ['trends', { pct: 30, silenceMin: 10080 }],
  ['panel-login', { silenceMin: 0 }],
  ['login-failed', { limit: 5, windowMin: 10, silenceMin: 1440 }],
  ['ssh-login', { silenceMin: 0 }],
  ['ssh-failed', { limit: 5, windowMin: 10, silenceMin: 1440 }],
  ['new-device', { silenceMin: 0 }],
  ['tailscale-device', { silenceMin: 0 }],
  ['action-done', { silenceMin: 30 }],
  ['backup-failed', { silenceMin: 10080 }],
  ['backup-late', { hours: 26, silenceMin: 1440 }],
  ['restore-due', { days: 35, silenceMin: 10080 }],
  ['repair-back', {}],
  ['repair-proposed', {}],
];

export const demoAlertRules = (): AlertRuleConfig[] =>
  DEFAULTS.map(([id, params]) => ({ id, enabled: true, params }));
