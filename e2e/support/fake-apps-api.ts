import type { Page } from '@playwright/test';
import { demoAppLogLine, demoApps, demoUptime, demoWebChecks } from '../../apps/web/src/demo/data/apps.ts';

const json = (body: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

/** Apps list, detail, checks and logs with fake data. Register after fakeHostApi so these routes win. */
export async function fakeAppsApi(page: Page): Promise<void> {
  await page.route('**/api/apps', (route) =>
    route.fulfill(
      json({ snapshot: demoApps(Date.now()), receivedAt: new Date().toISOString() }),
    ),
  );
  await page.route('**/api/problems**', (route) =>
    route.fulfill(json({ items: [], total: 0, page: 1, pageSize: 20 })),
  );
  await page.route('**/api/apps/*/actions', (route) => {
    const name = route.request().url().split('/').at(-2) ?? '';
    const { action } = route.request().postDataJSON() as { action: string };
    return route.fulfill(json({ app: name, action, ok: true }));
  });
  await page.route('**/api/checks', (route) => route.fulfill(json(demoWebChecks())));
  await page.route('**/api/apps/*/uptime', (route) => {
    const name = route.request().url().split('/').at(-2) ?? '';
    return route.fulfill(json(demoUptime(name, Date.now())));
  });
  await page.routeWebSocket(/\/api\/live/, (socket) => {
    socket.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as { type: string; topic: string };
      if (message.type !== 'subscribe') return;
      if (message.topic === 'apps')
        socket.send(JSON.stringify({ type: 'apps', data: demoApps(Date.now()) }));
      if (message.topic.startsWith('logs:'))
        socket.send(JSON.stringify({ type: 'log', app: 'nube', line: demoAppLogLine(Date.now()) }));
    });
  });
}
