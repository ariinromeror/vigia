import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { TimelinePage } from './timeline-page.tsx';

export const NOW = new Date(2026, 10, 30, 12, 0);
const DAY = 24 * 3600 * 1000;
/** The "GET /api/timeline?..." key for the last N days plus extra query text. */
export const key = (days: number, extra = '') =>
  `GET /api/timeline?from=${encodeURIComponent(new Date(NOW.getTime() - days * DAY).toISOString())}${extra}`;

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

export function renderPage(routes: MockRoutes) {
  const fetchMock = mockApi(routes);
  const client = fakeLiveClient();
  render(
    <LiveContext value={client}>
      <MemoryRouter>
        <TimelinePage />
      </MemoryRouter>
    </LiveContext>,
  );
  return { fetchMock, client };
}
