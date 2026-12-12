import type { Page } from '@playwright/test';

const json = (body: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

const NOW = () => new Date().toISOString();

const app = (name: string, image: string, state: string, extra: Record<string, unknown> = {}) => ({
  name,
  image,
  state,
  health: 'none',
  manageable: false,
  restartCount: 0,
  startedAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
  cpuPct: 2,
  memBytes: 88 * 1024 ** 2,
  ...extra,
});

const APPS = [
  app('caddy', 'caddy:2.8-alpine', 'running'),
  app('nube', 'nextcloud:29-apache', 'restarting', { restartCount: 4 }),
  app('blog', 'ghost:5-alpine', 'running', { manageable: true }),
  app('copias', 'restic/restic:0.17.3', 'exited', { cpuPct: 0, memBytes: 0 }),
];

const RENDER = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'tienda-demo',
  url: 'https://tienda-demo.onrender.com',
  kind: 'render',
  appName: 'tienda-demo',
  intervalS: 3600,
  timeoutS: 90,
  enabled: true,
};

function uptime(status: string) {
  const days = Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.now() - (29 - i) * 86_400_000).toISOString().slice(0, 10),
    status: i === 12 ? 'down' : i < 5 ? 'none' : 'up',
    downMinutes: i === 12 ? 45 : 0,
  }));
  const last = { checkId: RENDER.id, at: NOW(), status, httpCode: 200, durationMs: 38_000, errorCode: null };
  return { pct24h: 100, pct7d: 99.4, pct30d: 98.1, days, last };
}

/** Apps list, detail, checks and logs with fake data. Register after fakeHostApi so these routes win. */
export async function fakeAppsApi(page: Page): Promise<void> {
  await page.route('**/api/apps', (route) =>
    route.fulfill(json({ snapshot: { at: NOW(), apps: APPS }, receivedAt: NOW() })),
  );
  await page.route('**/api/problems**', (route) =>
    route.fulfill(json({ items: [], total: 0, page: 1, pageSize: 20 })),
  );
  await page.route('**/api/apps/*/actions', (route) => {
    const name = route.request().url().split('/').at(-2) ?? '';
    const { action } = route.request().postDataJSON() as { action: string };
    return route.fulfill(json({ app: name, action, ok: true }));
  });
  await page.route('**/api/checks', (route) => route.fulfill(json([RENDER])));
  await page.route('**/api/apps/*/uptime', (route) =>
    route.fulfill(json(route.request().url().includes('tienda-demo') ? uptime('asleep') : uptime('up'))),
  );
  await page.routeWebSocket(/\/api\/live/, (socket) => {
    socket.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as { type: string; topic: string };
      if (message.type !== 'subscribe') return;
      if (message.topic === 'apps')
        socket.send(JSON.stringify({ type: 'apps', data: { at: NOW(), apps: APPS } }));
      if (message.topic.startsWith('logs:'))
        socket.send(
          JSON.stringify({ type: 'log', app: 'nube', line: { at: NOW(), stream: 'stderr', text: 'worker restarted' } }),
        );
    });
  });
}
