import { describe, expect, it } from 'vitest';
import { ALERT_RULE_IDS, RULES } from './rules.ts';

describe('alert rules', () => {
  it('every rule has defaults that pass its schema', () => {
    for (const id of ALERT_RULE_IDS) {
      const rule = RULES[id];
      expect(rule.params.safeParse(rule.defaults).success, id).toBe(true);
      expect(rule.defaults.silenceMin, id).toBeTypeOf('number');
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

  it('security rules are panel-login, login-failed, ssh-login, ssh-failed, tailscale-device, action-done', () => {
    const security = ALERT_RULE_IDS.filter((id) => RULES[id].section === 'security').sort();
    expect(security).toEqual([
      'action-done',
      'login-failed',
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

  it('backup rules follow the plan', () => {
    expect(RULES['backup-failed'].section).toBe('system');
    expect(RULES['backup-failed'].level).toBe('warning');
    expect(RULES['backup-late'].defaults).toEqual({ hours: 26, silenceMin: 1440 });
    expect(RULES['restore-due'].level).toBe('info');
    expect(RULES['restore-due'].defaults).toEqual({ days: 35, silenceMin: 10080 });
    expect(RULES['backup-late'].params.safeParse({ hours: 0, silenceMin: 5 }).success).toBe(false);
  });
});
