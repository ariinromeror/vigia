import type { Page } from '@playwright/test';

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const problem = (id: string, patch: Record<string, unknown>) => ({
  id: `00000000-0000-4000-8000-00000000000${id}`,
  source: 'container',
  kind: 'app-error',
  subject: null,
  apps: ['nube'],
  status: 'open',
  count: 2,
  firstSeen: ago(300),
  lastSeen: ago(1),
  ...patch,
});

const ITEMS = [
  problem('1', { title: 'Memoria alta en nube' }),
  problem('2', {
    kind: 'oom-kill',
    source: 'journal',
    subject: 'fotos',
    apps: ['fotos'],
    status: 'resolved',
    title: 'x',
    count: 1,
  }),
  problem('3', {
    kind: 'ssh-failed',
    source: 'journal',
    apps: [],
    status: 'ignored',
    title: 'x',
    count: 3,
  }),
];

const json = (body: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

const DETAIL = {
  ...ITEMS[0],
  sample: 'ERROR memory limit reached',
  resolvedAt: ago(200),
  reopenedAt: ago(1),
  reopenCount: 1,
  hasNote: true,
};
const EVENTS = [
  { at: ago(1), message: 'Memory is rising while it makes previews', app: 'nube' },
  { at: ago(300), message: 'Hit the limit and the system restarted nube', app: 'nube' },
];
const NOTE = {
  body: 'Happened after uploading the trip photos.\nRestarted nube and set preview_concurrency_all to 2.',
  updatedAt: ago(199),
};

/** Problems list, detail, events and note with fake data. Register after fakeHostApi so these routes win. */
export async function fakeProblemsApi(page: Page): Promise<void> {
  await page.route('**/api/problems**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/note')) return route.fulfill(json(NOTE));
    if (path.endsWith('/events')) return route.fulfill(json(EVENTS));
    if (path === '/api/problems')
      return route.fulfill(json({ items: ITEMS, total: ITEMS.length, page: 1, pageSize: 20 }));
    return route.fulfill(json(DETAIL));
  });
}
