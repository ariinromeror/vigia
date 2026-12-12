import type { Page } from '@playwright/test';

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const event = (id: string, patch: Record<string, unknown>) => ({
  id,
  at: ago(1),
  endedAt: null,
  kind: 'action',
  subject: null,
  app: null,
  problemId: null,
  data: {},
  ...patch,
});

const EVENTS = [
  event('1', { kind: 'internet-outage', at: ago(0.5) }),
  event('2', {
    kind: 'problem-new',
    at: ago(1),
    subject: 'Memoria alta en nube',
    app: 'nube',
    problemId: '00000000-0000-4000-8000-000000000001',
  }),
  event('3', {
    kind: 'app-down',
    at: ago(3),
    endedAt: ago(2.95),
    subject: 'fotos',
    app: 'fotos',
  }),
  event('4', { kind: 'ssh-login', at: ago(30), subject: 'arin', data: { ip: '192.168.1.20' } }),
  event('5', { kind: 'maintenance', at: ago(54), endedAt: ago(53.3), subject: 'todo el servidor' }),
];

/** Timeline events with fake data. Register after fakeHostApi so this route wins. */
export async function fakeTimelineApi(page: Page): Promise<void> {
  await page.route('**/api/timeline**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ events: EVENTS, truncated: false }),
    }),
  );
}
