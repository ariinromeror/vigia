import { ALERT_RULE_IDS, RULES } from '@vigia/shared';
import type { AlertRuleId, AlertSection } from '@vigia/shared';

export const SECTION_ORDER: readonly AlertSection[] = [
  'power',
  'apps',
  'server',
  'system',
  'security',
];

/** Rules of one section, in the order of RULES. */
export function rulesOfSection(section: AlertSection): AlertRuleId[] {
  return ALERT_RULE_IDS.filter((id) => RULES[id].section === section);
}

/**
 * Number fields shown for a rule, in the order of its defaults.
 * A rule whose default silence is 0 (it always notifies) has no "No repetir" field.
 */
export function fieldsOfRule(id: AlertRuleId): string[] {
  const { defaults } = RULES[id];
  return Object.keys(defaults).filter((key) => !(key === 'silenceMin' && defaults[key] === 0));
}
