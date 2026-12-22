import { NoiseApproveInput } from '@vigia/shared';
import { refuseBadCode } from './action-code.ts';
import { localizeRule } from './localize.ts';
import { badRequest, noContent, notFound, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const NOT_FOUND = 'NOISE_NOT_FOUND';

/**
 * Noise rules in the demo. Approving checks the code like an action does and changes only this tab's memory.
 * Removing a rule gives what it muted back to the real list, as the real server does.
 */
export const NOISE_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/noise-rules',
    handle: ({ state }) => ok({ items: state.noiseRules.map((rule) => localizeRule(rule, state.lang())) }),
  },
  {
    method: 'POST',
    pattern: '/api/noise-rules/approve',
    handle: ({ state, body }) => {
      const refused = refuseBadCode(body, 'NOISE_CODE_INVALID');
      if (refused) return refused;
      const input = NoiseApproveInput.safeParse(body);
      if (!input.success) return badRequest('NOISE_INVALID');
      const waiting = state.noiseRules.filter((rule) => rule.status === 'proposed' && input.data.ids.includes(rule.id));
      const at = new Date(state.now()).toISOString();
      state.noiseRules = state.noiseRules.map((rule) =>
        waiting.includes(rule) ? { ...rule, status: 'active', approvedAt: at } : rule,
      );
      return ok({ approved: waiting.map((rule) => rule.id) });
    },
  },
  {
    method: 'POST',
    pattern: '/api/noise-rules/:id/reject',
    handle: ({ state, params }) => {
      if (!state.noiseRules.some((rule) => rule.id === params.id && rule.status === 'proposed')) return notFound(NOT_FOUND);
      state.noiseRules = state.noiseRules.filter((rule) => rule.id !== params.id);
      return noContent();
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/noise-rules/:id',
    handle: ({ state, params }) => {
      const rule = state.noiseRules.find((item) => item.id === params.id && item.status === 'active');
      if (!rule) return notFound(NOT_FOUND);
      state.noiseRules = state.noiseRules.filter((item) => item.id !== rule.id);
      state.problems = state.problems.map((problem) =>
        problem.scope === 'muted' ? { ...problem, scope: 'real', mutedReason: null } : problem,
      );
      return noContent();
    },
  },
];
