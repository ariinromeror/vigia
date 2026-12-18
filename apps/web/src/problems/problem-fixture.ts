import type { ProblemSummary } from '@vigia/shared';

/** A ProblemSummary for tests; override only what the test cares about. */
export function problem(patch: Partial<ProblemSummary> = {}): ProblemSummary {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    source: 'container',
    kind: 'app-error',
    title: 'Memoria alta en nube',
    subject: null,
    apps: ['nube'],
    status: 'open',
    scope: 'real',
    count: 2,
    firstSeen: '2030-01-01T09:00:00.000Z',
    lastSeen: '2030-01-02T09:58:00.000Z',
    ...patch,
  };
}

export function listBody(items: ProblemSummary[], extra: { total?: number; page?: number } = {}) {
  return { items, total: extra.total ?? items.length, page: extra.page ?? 1, pageSize: 10 };
}
