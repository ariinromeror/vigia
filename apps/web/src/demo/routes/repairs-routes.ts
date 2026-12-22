import { demoProposals, demoRepairHistory, demoScoreboard, demoToRepair } from '../data/repairs.ts';
import { refuseBadCode } from './action-code.ts';
import { badRequest, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

/** The Reparador in the demo: invented lists, "Aprobar" answers as if it worked and nothing is saved. */
export const REPAIRS_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/repairs/scoreboard', handle: () => ok(demoScoreboard()) },
  {
    method: 'GET',
    pattern: '/api/repairs/proposals',
    handle: ({ state, query }) => ok({ items: query.get('status') === 'waiting' ? demoProposals(state.now(), state.lang()) : [] }),
  },
  {
    method: 'GET',
    pattern: '/api/repairs',
    handle: ({ state, query }) => {
      const section = query.get('section') ?? 'to-repair';
      if (section === 'history') return ok({ items: demoRepairHistory(state.now(), state.lang()) });
      if (section === 'to-repair') return ok({ items: demoToRepair(state.now(), state.lang()) });
      return section === 'waiting' ? ok({ items: [] }) : badRequest('REPAIR_BAD_REQUEST');
    },
  },
  {
    method: 'POST',
    pattern: '/api/repairs/proposals/:id/approve',
    handle: ({ state, body }) =>
      refuseBadCode(body, 'ACTION_CODE_INVALID') ?? ok({ ...(demoProposals(state.now(), state.lang())[0] ?? {}), status: 'done' }),
  },
  {
    method: 'POST',
    pattern: '/api/repairs/proposals/:id/reject',
    handle: ({ state }) => ok({ ...(demoProposals(state.now(), state.lang())[0] ?? {}), status: 'rejected' }),
  },
];
