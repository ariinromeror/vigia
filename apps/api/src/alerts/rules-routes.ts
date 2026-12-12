import { alertRules, getRuleConfig } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ALERT_RULE_IDS, AlertRulesUpdate, RULES } from '@vigia/shared';
import type { AlertRuleConfig, AuditDetail } from '@vigia/shared';
import type { FastifyInstance } from 'fastify';
import type { z } from 'zod';
import { auditRequest } from '../audit/audit-request.ts';
import { requireSession } from '../auth/require-session.ts';
import { ruleChanges } from './rules-changes.ts';

export interface RulesRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

const invalid = (rule?: string, field?: string) => ({
  error: 'ALERT_RULE_INVALID',
  ...(rule !== undefined && { rule }),
  ...(field !== undefined && { field }),
});

/** Name of the offending param: its path, or the first unknown key for a strict object. */
function fieldOf(issue: z.core.$ZodIssue | undefined): string | undefined {
  if (!issue) return undefined;
  const named = issue.path[0];
  if (named !== undefined) return String(named);
  return issue.code === 'unrecognized_keys' ? issue.keys[0] : undefined;
}

/** /api/alerts/rules: on/off and numbers per rule; PUT changes only the listed rules. */
export function registerRulesRoutes(app: FastifyInstance, deps: RulesRoutesDeps): void {
  const { db, serverId } = deps;
  const auditDeps = { db, serverId, now: deps.clock, log: app.log };

  const readAll = (): Promise<AlertRuleConfig[]> =>
    Promise.all(ALERT_RULE_IDS.map((id) => getRuleConfig(db, serverId, id)));

  app.get('/api/alerts/rules', { preHandler: requireSession }, async (_request, reply) =>
    reply.code(200).send(await readAll()),
  );

  app.put('/api/alerts/rules', { preHandler: requireSession }, async (request, reply) => {
    const body = AlertRulesUpdate.safeParse(request.body);
    if (!body.success) return reply.code(400).send(invalid());
    // Validate everything first so a bad rule saves nothing.
    const planned: AlertRuleConfig[] = [];
    const changes: AuditDetail[] = [];
    for (const rule of body.data.rules) {
      const checked = RULES[rule.id].params.partial().safeParse(rule.params);
      if (!checked.success) {
        const field = fieldOf(checked.error.issues[0]);
        return reply.code(400).send(invalid(rule.id, field));
      }
      const current = await getRuleConfig(db, serverId, rule.id);
      const next = {
        id: rule.id,
        enabled: rule.enabled,
        params: { ...current.params, ...(checked.data as Record<string, number>) },
      };
      planned.push(next);
      changes.push(...ruleChanges(current, next));
    }
    const now = new Date(deps.clock());
    for (const rule of planned) {
      const values = { enabled: rule.enabled, params: rule.params, updatedAt: now };
      await db
        .insert(alertRules)
        .values({ serverId, ruleId: rule.id, ...values })
        .onConflictDoUpdate({ target: [alertRules.serverId, alertRules.ruleId], set: values });
    }
    for (const detail of changes) await auditRequest(auditDeps, request, 'rules.changed', detail);
    return reply.code(200).send(await readAll());
  });
}
