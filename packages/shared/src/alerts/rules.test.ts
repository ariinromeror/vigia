import { describe, expect, it } from 'vitest';
import { ALERT_RULE_IDS, RULES } from './rules.ts';

describe('alert rules', () => {
  it('every rule has defaults that pass its schema', () => {
    for (const id of ALERT_RULE_IDS) {
      const rule = RULES[id];
      expect(rule.params.safeParse(rule.defaults).success, id).toBe(true);
      // A rule with no parameters at all (the repair notices) has no silence either.
      if (Object.keys(rule.defaults).length > 0) expect(rule.defaults.silenceMin, id).toBeTypeOf('number');
    }
  });

  it('percent over 100 is invalid', () => {
    expect(
      RULES['memory-high'].params.safeParse({ ...RULES['memory-high'].defaults, limitPct: 101 })
        .success,
    ).toBe(false);
    expect(
      RULES['disk-high'].params.safeParse({ ...RULES['disk-high'].defaults, limitPct: 0 }).success,
    ).toBe(false);
  });

  it('temperature outside 40-110 is invalid', () => {
    expect(
      RULES['temp-high'].params.safeParse({ ...RULES['temp-high'].defaults, limitC: 200 }).success,
    ).toBe(false);
  });

  it('unknown fields are rejected', () => {
    expect(RULES['power-loss'].params.safeParse({ silenceMin: 30, extra: 1 }).success).toBe(false);
  });

  it('security rules are panel-login, login-failed, ssh-login, ssh-failed, new-device, tailscale-device, action-done', () => {
    const security = ALERT_RULE_IDS.filter((id) => RULES[id].section === 'security').sort();
    expect(security).toEqual([
      'action-done',
      'login-failed',
      'new-device',
      'panel-login',
      'ssh-failed',
      'ssh-login',
      'tailscale-device',
    ]);
  });

  it('levels and defaults follow the plan', () => {
    expect(RULES['power-loss'].level).toBe('critical');
    expect(RULES['ssh-login'].level).toBe('info');
    expect(RULES['memory-high'].level).toBe('warning');
    expect(RULES['action-done'].defaultEnabled).toBe(true);
    expect(RULES['disk-high'].defaults).toEqual({ limitPct: 85, silenceMin: 360 });
  });

  it('the repair notices are enabled apps rules without parameters', () => {
    expect(RULES['repair-back']).toMatchObject({ section: 'apps', level: 'warning', defaultEnabled: true, defaults: {} });
    expect(RULES['repair-proposed']).toMatchObject({ section: 'apps', level: 'info', defaultEnabled: true, defaults: {} });
    expect(RULES['repair-back'].params.safeParse({}).success).toBe(true);
    expect(RULES['repair-back'].params.safeParse({ silenceMin: 5 }).success).toBe(false);
  });

  it('backup rules follow the plan', () => {
    expect(RULES['backup-failed'].section).toBe('system');
    expect(RULES['backup-failed'].level).toBe('warning');
    expect(RULES['backup-late'].defaults).toEqual({ hours: 26, silenceMin: 1440 });
    expect(RULES['restore-due'].level).toBe('info');
    expect(RULES['restore-due'].defaults).toEqual({ days: 35, silenceMin: 10080 });
    expect(RULES['backup-late'].params.safeParse({ hours: 0, silenceMin: 5 }).success).toBe(false);
  });

  it('new-device exists, is on by default and never silences', () => {
    expect(ALERT_RULE_IDS).toContain('new-device');
    expect(RULES['new-device'].defaultEnabled).toBe(true);
    expect(RULES['new-device'].level).toBe('critical');
    expect(RULES['new-device'].defaults).toEqual({ silenceMin: 0 });
  });

  it('web-slow warns about apps, is on by default and follows the plan numbers', () => {
    expect(ALERT_RULE_IDS.indexOf('web-slow')).toBe(ALERT_RULE_IDS.indexOf('app-down') + 1);
    expect(RULES['web-slow'].section).toBe('apps');
    expect(RULES['web-slow'].level).toBe('warning');
    expect(RULES['web-slow'].defaultEnabled).toBe(true);
    expect(RULES['web-slow'].defaults).toEqual({ limitS: 3, limit: 5, silenceMin: 60 });
  });

  it('web-slow seconds must be between 1 and 120', () => {
    const ok = { limitS: 3, limit: 5, silenceMin: 60 };
    expect(RULES['web-slow'].params.safeParse({ ...ok, limitS: 1 }).success).toBe(true);
    expect(RULES['web-slow'].params.safeParse({ ...ok, limitS: 120 }).success).toBe(true);
    expect(RULES['web-slow'].params.safeParse({ ...ok, limitS: 0 }).success).toBe(false);
    expect(RULES['web-slow'].params.safeParse({ ...ok, limitS: 121 }).success).toBe(false);
  });

  it('failed logins ring at most once a day by default', () => {
    expect(RULES['login-failed'].defaults.silenceMin).toBe(1440);
    expect(RULES['ssh-failed'].defaults.silenceMin).toBe(1440);
  });
});
