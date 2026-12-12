import type { AlertRuleConfig, AuditDetail } from '@vigia/shared';

/** One audit detail per switch or number that really changed (rule, from, to). */
export function ruleChanges(before: AlertRuleConfig, after: AlertRuleConfig): AuditDetail[] {
  const changes: AuditDetail[] = [];
  if (before.enabled !== after.enabled) {
    changes.push({ rule: before.id, from: before.enabled ? 'on' : 'off', to: after.enabled ? 'on' : 'off' });
  }
  const names = Object.keys(after.params);
  for (const name of names) {
    const from = before.params[name] as number;
    const to = after.params[name] as number;
    if (from !== to) changes.push({ rule: `${before.id}.${name}`, from, to });
  }
  return changes;
}
