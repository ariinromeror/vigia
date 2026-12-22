import { ProblemScope, ProblemStatusInput, type ProblemDetail, type ProblemSummary } from '@vigia/shared';
import { demoProblemEvents } from '../data/problems.ts';
import type { DemoState } from '../demo-state-types.ts';
import { localizeProblem } from './localize.ts';
import { badRequest, notFound, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const PAGE_SIZE = 25;
export const PROBLEM_NOT_FOUND = 'PROBLEM_NOT_FOUND';

export const findProblem = (state: DemoState, id: string | undefined) =>
  state.problems.find((problem) => problem.id === id);

function toSummary(detail: ProblemDetail): ProblemSummary {
  const { id, source, kind, title, subject, apps, status, scope, count, firstSeen, lastSeen } = detail;
  return { id, source, kind, title, subject, apps, status, scope, count, firstSeen, lastSeen };
}

/** Same effect as the real server: resolving stamps the time, reopening counts one more reopening. */
function applyStatus(problem: ProblemDetail, status: ProblemDetail['status'], nowIso: string): ProblemDetail {
  if (status === problem.status) return problem;
  if (status === 'resolved') return { ...problem, status, resolvedAt: nowIso };
  if (status === 'open' && problem.status === 'resolved')
    return { ...problem, status, resolvedAt: null, reopenedAt: nowIso, reopenCount: problem.reopenCount + 1 };
  return { ...problem, status };
}

/** Problems list (with filters; `real` unless asked otherwise), one problem, changing its status, and its events. */
export const PROBLEMS_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/problems',
    handle: ({ state, query }) => {
      const text = (query.get('q') ?? '').toLowerCase();
      const scope = ProblemScope.safeParse(query.get('scope') ?? 'real').data ?? 'real';
      const localized = state.problems.map((problem) => localizeProblem(problem, state.lang()));
      const matching = localized.filter(
        (problem) =>
          problem.scope === scope &&
          (text === '' || problem.title.toLowerCase().includes(text)) &&
          (!query.get('app') || problem.apps.includes(query.get('app') ?? '')) &&
          (!query.get('source') || problem.source === query.get('source')) &&
          (!query.get('status') || problem.status === query.get('status')),
      );
      const page = Math.max(1, Number(query.get('page')) || 1);
      const items = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(toSummary);
      return ok({ items, total: matching.length, page, pageSize: PAGE_SIZE });
    },
  },
  {
    method: 'GET',
    pattern: '/api/problems/:id',
    handle: ({ state, params }) => {
      const problem = findProblem(state, params.id);
      return problem ? ok(localizeProblem(problem, state.lang())) : notFound(PROBLEM_NOT_FOUND);
    },
  },
  {
    method: 'PATCH',
    pattern: '/api/problems/:id',
    handle: ({ state, params, body }) => {
      const problem = findProblem(state, params.id);
      if (!problem) return notFound(PROBLEM_NOT_FOUND);
      const input = ProblemStatusInput.safeParse(body);
      if (!input.success) return badRequest('PROBLEM_STATUS_INVALID');
      const changed = applyStatus(problem, input.data.status, new Date(state.now()).toISOString());
      state.problems = state.problems.map((item) => (item.id === changed.id ? changed : item));
      return ok(localizeProblem(changed, state.lang()));
    },
  },
  {
    method: 'GET',
    pattern: '/api/problems/:id/events',
    handle: ({ state, params }) =>
      findProblem(state, params.id) ? ok(demoProblemEvents(params.id ?? '', state.now())) : notFound(PROBLEM_NOT_FOUND),
  },
];
