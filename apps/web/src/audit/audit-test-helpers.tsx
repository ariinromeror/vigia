import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import { mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { AuditPage } from './audit-page.tsx';

/** Monday 30 November 2026, noon, local time. */
export const NOW = new Date(2026, 10, 30, 12, 0);

/** Freezes Date at NOW for every test of the file (timers stay real). */
export function freezeNow() {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });
}

/** The "GET /api/audit?range=7d..." key; `extra` is the rest of the query ("&kind=settings"). */
export const key = (range: string, extra = '') => `GET /api/audit?range=${range}${extra}`;

export function renderPage(routes: MockRoutes) {
  const fetchMock = mockApi(routes);
  render(
    <MemoryRouter>
      <AuditPage />
    </MemoryRouter>,
  );
  return { fetchMock };
}
