import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { ProblemDetail, ProblemOccurrence } from '@vigia/shared';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { problem } from '../problems/problem-fixture.ts';
import { ProblemDetailPage } from './problem-detail-page.tsx';

export const ID = '11111111-1111-4111-8111-111111111111';

/** A ProblemDetail for tests; override only what the test cares about. */
export function detail(patch: Partial<ProblemDetail> = {}): ProblemDetail {
  return {
    ...problem(),
    sample: 'ERROR memory limit reached',
    resolvedAt: null,
    reopenedAt: null,
    reopenCount: 0,
    hasNote: false,
    mutedReason: null,
    ...patch,
  };
}

export const OCCURRENCES: ProblemOccurrence[] = [
  { at: '2030-01-02T09:58:00.000Z', message: 'Memory is rising', app: 'nube' },
  { at: '2030-01-01T09:00:00.000Z', message: 'Hit the limit', app: 'nube' },
];

export const NOTE = { body: 'Restarted nube', updatedAt: '2030-01-01T23:05:00.000Z' };

/** Renders the detail page at /problems/:id with the given API routes. */
export function renderDetail(routes: MockRoutes) {
  const fetchMock = mockApi({
    [`GET /api/problems/${ID}/events`]: () => ({ status: 200, body: OCCURRENCES }),
    [`GET /api/problems/${ID}/repair`]: () => ({ status: 200, body: { repair: null, repo: 'someone/my-shop' } }),
    ...routes,
  });
  const client = fakeLiveClient();
  render(
    <LiveContext value={client}>
      <MemoryRouter initialEntries={[`/problems/${ID}`]}>
        <Routes>
          <Route path="problems/:id" element={<ProblemDetailPage />} />
        </Routes>
      </MemoryRouter>
    </LiveContext>,
  );
  return { fetchMock, client };
}
