import { RULES } from '@vigia/shared';
import type { AlertRuleId } from '@vigia/shared';
import { getRuleConfig } from '@vigia/db';
import type { Db } from '@vigia/db';

/** Numbers of each rule an evaluator needs; a missing rule falls back to the defaults. */
export type RuleParams = Partial<Record<AlertRuleId, Record<string, number>>>;

/** One number of a rule: the saved one, or the default. Never undefined. */
export function param(rules: RuleParams, id: AlertRuleId, key: string): number {
  return rules[id]?.[key] ?? RULES[id].defaults[key] ?? 0;
}

/**
 * Loads the saved numbers of the given rules. The on/off switch is not read here:
 * raiseAlert drops the notice of a disabled rule, so evaluators stay simple.
 */
export async function loadRuleParams(
  db: Db,
  serverId: string,
  ids: readonly AlertRuleId[],
): Promise<RuleParams> {
  const out: RuleParams = {};
  for (const id of ids) out[id] = (await getRuleConfig(db, serverId, id)).params;
  return out;
}
