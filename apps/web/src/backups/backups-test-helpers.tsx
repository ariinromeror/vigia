import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import { mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { BackupsPage } from './backups-page.tsx';
import { NOW } from './backups-fixture.ts';

export const BACKUPS_KEY = 'GET /api/backups';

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

/** The page at `url` (use "/?tab=history" for the second tab), answering `body` for GET /api/backups. */
export function renderPage(routes: MockRoutes, url = '/') {
  const fetchMock = mockApi(routes);
  render(
    <MemoryRouter initialEntries={[url]}>
      <BackupsPage />
    </MemoryRouter>,
  );
  return fetchMock;
}

export const reply = (body: unknown): MockRoutes => ({
  [BACKUPS_KEY]: () => ({ status: 200, body }),
});
