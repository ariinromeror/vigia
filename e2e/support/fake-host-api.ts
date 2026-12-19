import type { Page } from '@playwright/test';
import { demoHostHistory, demoHostStatus, demoTrafficLight, HOST_RANGES, type DemoHostRange } from '../../apps/web/src/demo/data/host.ts';

const json = (body: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

function rangeOf(url: string): DemoHostRange {
  const asked = new URL(url).searchParams.get('range') ?? '';
  return HOST_RANGES.find((range) => range === asked) ?? '24h';
}

/** Answers every API call the Inicio and Servidor screens make, and the live socket, with fake data. */
export async function fakeHostApi(page: Page): Promise<void> {
  await page.route('**/api/session', (route) =>
    route.fulfill(
      json({
        username: 'e2e',
        csrfToken: 'csrf',
        expiresAt: new Date(Date.now() + 3.6e6).toISOString(),
      }),
    ),
  );
  // Home calls this on every move; with a fake session the real server would answer 401 and end it.
  await page.route('**/api/visit', (route) => route.fulfill(json({ recap: null })));
  await page.route('**/api/status/traffic-light', (route) => route.fulfill(json(demoTrafficLight())));
  await page.route('**/api/host/status', (route) =>
    route.fulfill(
      json({ status: demoHostStatus(Date.now()), receivedAt: new Date().toISOString() }),
    ),
  );
  await page.route('**/api/metrics/host?*', (route) =>
    route.fulfill(json(demoHostHistory(rangeOf(route.request().url()), Date.now()))),
  );
  await page.route('**/api/apps', (route) =>
    route.fulfill(json({ at: new Date().toISOString(), apps: [] })),
  );
  await page.routeWebSocket(/\/api\/live/, (socket) => {
    socket.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as { type: string; topic: string };
      if (message.type === 'subscribe' && message.topic === 'host')
        socket.send(JSON.stringify({ type: 'host', data: demoHostStatus(Date.now()) }));
    });
  });
}
