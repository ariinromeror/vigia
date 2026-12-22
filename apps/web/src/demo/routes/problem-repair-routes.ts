import type { RepairView } from '@vigia/shared';
import { demoToRepair, demoWaitingRepair } from '../data/repairs.ts';
import { isoAt } from '../data/time.ts';
import { localizeProblem } from './localize.ts';
import { findProblem } from './problems-routes.ts';
import { created, notFound, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const NOT_FOUND = 'REPAIR_PROBLEM_NOT_FOUND';
let counter = 0;

/** The buttons of a problem in the demo: what is on the list, and «Dejar para reparar» (answers well, saves nothing). */
export const PROBLEM_REPAIR_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/problems/:id/repair',
    handle: ({ state, params }) => {
      const problem = findProblem(state, params.id);
      if (!problem) return notFound(NOT_FOUND);
      const listed = [...demoToRepair(state.now(), state.lang()), demoWaitingRepair(state.now(), state.lang())];
      const repair = listed.find((r) => r.problemId === problem.id) ?? null;
      // A problem with no app has no card, so no repository: the web then says Claude cannot change code.
      return ok({ repair, repo: problem.apps.length > 0 ? 'vigia-demo/sample-app' : null });
    },
  },
  {
    method: 'POST',
    pattern: '/api/problems/:id/repair',
    handle: ({ state, params }) => {
      const problem = findProblem(state, params.id);
      if (!problem) return notFound(NOT_FOUND);
      counter += 1;
      const view: RepairView = {
        id: `5a1e0c52-3d4b-4f60-9a71-c0ffee${String(counter).padStart(6, '0')}`,
        problemId: problem.id,
        problemTitle: localizeProblem(problem, state.lang()).title,
        app: problem.apps[0] ?? null,
        state: 'to-repair',
        origin: 'panel',
        createdAt: isoAt(state.now()),
        appliedAt: null,
        closedAt: null,
        summary: null,
        failReason: null,
        lastNote: null,
      };
      return created(view);
    },
  },
];
