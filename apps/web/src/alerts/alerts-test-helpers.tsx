import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ALERT_RULE_IDS, RULES } from '@vigia/shared';
import { mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { AlertsPage } from './alerts-page.tsx';

/** Every rule with its default numbers; "Acción hecha" starts off, like the real defaults. */
export const DEFAULT_RULES = ALERT_RULE_IDS.map((id) => ({
  id,
  enabled: RULES[id].defaultEnabled,
  params: { ...RULES[id].defaults },
}));

/** Renders /alerts with the default rules; `routes` overrides or adds API routes. */
export function renderAlerts(routes: MockRoutes = {}) {
  const fetchMock = mockApi({
    'GET /api/alerts/rules': () => ({ status: 200, body: DEFAULT_RULES }),
    ...routes,
  });
  render(
    <MemoryRouter>
      <AlertsPage />
    </MemoryRouter>,
  );
  return { fetchMock };
}
