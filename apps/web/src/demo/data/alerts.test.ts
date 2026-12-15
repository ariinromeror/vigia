import { describe, expect, it } from 'vitest';
import { ALERT_RULE_IDS, RULES } from '@vigia/shared';
import { demoAlertRules } from './alerts.ts';

describe('demo alert rules', () => {
  it('there is one enabled rule for every known rule id, in the same order', () => {
    const rules = demoAlertRules();
    expect(rules.map((rule) => rule.id)).toEqual([...ALERT_RULE_IDS]);
    expect(rules.every((rule) => rule.enabled)).toBe(true);
  });

  it('every rule keeps the default values of the shared rules', () => {
    for (const rule of demoAlertRules()) expect(rule.params, rule.id).toEqual(RULES[rule.id].defaults);
  });

  it('every rule passes the strict parameters of its shared rule', () => {
    for (const rule of demoAlertRules())
      expect(RULES[rule.id].params.safeParse(rule.params).success, rule.id).toBe(true);
  });
});
