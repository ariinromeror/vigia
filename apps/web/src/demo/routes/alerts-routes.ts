import { AlertRulesUpdate, type AlertRuleConfig } from '@vigia/shared';
import { badRequest, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const invalid = (rule?: string, field?: string) => ({
  status: 400,
  body: { error: 'ALERT_RULE_INVALID', ...(rule && { rule }), ...(field && { field }) },
});

/** Alert rules: read them all, save a switch or a few numbers (a bad one saves nothing). */
export const ALERTS_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/alerts/rules', handle: ({ state }) => ok(state.alertRules) },
  {
    method: 'PUT',
    pattern: '/api/alerts/rules',
    handle: ({ state, body }) => {
      const update = AlertRulesUpdate.safeParse(body);
      if (!update.success) return badRequest('ALERT_RULE_INVALID');
      const next = new Map<string, AlertRuleConfig>();
      for (const rule of update.data.rules) {
        const current = state.alertRules.find((item) => item.id === rule.id);
        if (!current) return invalid(rule.id);
        const unknown = Object.keys(rule.params).find((field) => !(field in current.params));
        if (unknown) return invalid(rule.id, unknown);
        next.set(rule.id, { id: rule.id, enabled: rule.enabled, params: { ...current.params, ...rule.params } });
      }
      state.alertRules = state.alertRules.map((rule) => next.get(rule.id) ?? rule);
      return ok(state.alertRules);
    },
  },
];
