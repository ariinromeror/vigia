import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import { mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { SettingsPage } from './settings-page.tsx';

export const NOW = new Date(2026, 10, 30, 10, 45);

/** Freezes Date at NOW (10:45 local) for every test of the file; timers stay real. */
export function freezeNow() {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });
}

export const PHONE = {
  id: 'p1',
  label: 'iPhone',
  createdAt: new Date(2026, 10, 29, 9, 0).toISOString(),
  lastOkAt: null,
  lastError: null,
};

export const NOTIFY_ON = {
  status: 200,
  body: { enabled: true, heartbeat: { lastOkAt: null, lastError: null } },
};

export const APPS = {
  status: 200,
  body: { snapshot: { at: NOW.toISOString(), apps: [{ name: 'nube' }, { name: 'fotos' }] } },
};

/** Window that ends `minutes` after NOW. */
export function windowBody(minutes: number, scope = 'all') {
  return {
    id: 'w1',
    scope,
    startsAt: NOW.toISOString(),
    endsAt: new Date(NOW.getTime() + minutes * 60_000).toISOString(),
    endedAt: null,
  };
}

/** Renders /settings with sensible empty defaults; `routes` overrides them. */
export function renderSettings(routes: MockRoutes = {}) {
  const fetchMock = mockApi({
    'GET /api/settings/notify': () => NOTIFY_ON,
    'GET /api/push/subscriptions': () => ({ status: 200, body: { items: [PHONE] } }),
    'GET /api/maintenance': () => ({ status: 200, body: [] }),
    'GET /api/apps': () => APPS,
    'GET /api/passkeys': () => ({ status: 200, body: { items: [] } }),
    'GET /api/noise-rules': () => ({ status: 200, body: { items: [] } }),
    'GET /api/settings/repairer-keys': () => ({ status: 200, body: { items: [] } }),
    ...routes,
  });
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
  return { fetchMock };
}

/** JSON body of a request that the page sent. */
export function jsonBody(init: RequestInit | undefined): unknown {
  return typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
}
