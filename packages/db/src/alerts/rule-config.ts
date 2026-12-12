import { and, eq } from 'drizzle-orm';
import { RULES } from '@vigia/shared';
import type { AlertRuleConfig, AlertRuleId } from '@vigia/shared';
import type { Db } from '../client.ts';
import { alertRules } from '../schema/alerts.ts';

/** Saved switch and numbers of a rule; a missing row (or missing number) falls back to the defaults. */
export async function getRuleConfig(
  db: Db,
  serverId: string,
  id: AlertRuleId,
): Promise<AlertRuleConfig> {
  const def = RULES[id];
  const [row] = await db
    .select()
    .from(alertRules)
    .where(and(eq(alertRules.serverId, serverId), eq(alertRules.ruleId, id)));
  if (!row) return { id, enabled: def.defaultEnabled, params: { ...def.defaults } };
  return {
    id,
    enabled: row.enabled,
    params: { ...def.defaults, ...(row.params as Record<string, number>) },
  };
}
