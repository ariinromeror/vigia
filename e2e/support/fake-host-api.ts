import type { Page } from '@playwright/test';

const GB = 1024 ** 3;
const POINTS = 48;
const BUCKET_S = 1800;

function hostStatus(): Record<string, unknown> {
  return {
    at: new Date().toISOString(),
    cpuPct: 14,
    memUsedBytes: 2.9 * GB,
    memTotalBytes: 3.8 * GB,
    swapUsedBytes: 0,
    swapTotalBytes: 0,
    diskUsedBytes: 60 * GB,
    diskTotalBytes: 153 * GB,
    load1: 0.4,
    load5: 0.3,
    load15: 0.2,
    netRxBps: 2048,
    netTxBps: 1024,
    uptimeS: 21 * 86_400,
    tempC: 52,
    battery: null,
    smart: null,
    facts: null,
  };
}

function history(): Record<string, unknown> {
  const end = Date.now();
  const points = Array.from({ length: POINTS }, (_, index) => ({
    t: new Date(end - (POINTS - index) * BUCKET_S * 1000).toISOString(),
    cpu: 10 + (index % 7),
    mem: (2.5 + (index % 5) / 10) * GB,
    swap: 0,
    disk: 60 * GB,
    temp: 48 + (index % 6),
    load1: 0.2 + (index % 4) / 10,
    rx: 1500 + index * 10,
    tx: 800 + index * 5,
    battery: null,
  }));
  return { range: '24h', bucketS: BUCKET_S, points };
}

const json = (body: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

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
  await page.route('**/api/status/traffic-light', (route) =>
    route.fulfill(json({ level: 'green', reasons: [] })),
  );
  await page.route('**/api/host/status', (route) =>
    route.fulfill(json({ status: hostStatus(), receivedAt: new Date().toISOString() })),
  );
  await page.route('**/api/metrics/host?*', (route) => route.fulfill(json(history())));
  await page.route('**/api/apps', (route) =>
    route.fulfill(json({ at: new Date().toISOString(), apps: [] })),
  );
  await page.routeWebSocket(/\/api\/live/, (socket) => {
    socket.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as { type: string; topic: string };
      if (message.type === 'subscribe' && message.topic === 'host')
        socket.send(JSON.stringify({ type: 'host', data: hostStatus() }));
    });
  });
}
