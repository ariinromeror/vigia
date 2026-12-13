import type { Page } from '@playwright/test';

export type BackupsScenario = 'healthy' | 'failed' | 'local-only' | 'empty';

const GB = 1024 ** 3;
const NIGHTS = 14;

/** The 04:00 backup of `daysAgo` days ago (20 minutes long). Override what matters. */
function run(daysAgo: number, patch: Record<string, unknown> = {}) {
  const start = new Date();
  start.setDate(start.getDate() - daysAgo);
  start.setHours(4, 0, 0, 0);
  return {
    id: `run-${String(daysAgo)}`,
    status: 'ok',
    sizeBytes: Math.round(3.2 * GB),
    offsite: true,
    errorCode: null,
    errorMessage: null,
    items: {},
    startedAt: start.toISOString(),
    finishedAt: new Date(start.getTime() + 20 * 60_000).toISOString(),
    ...patch,
  };
}

const FAILED = {
  status: 'failed',
  sizeBytes: null,
  offsite: false,
  errorCode: 'db_unreachable',
  errorMessage: 'A las 04:00 vigia-db no respondía y no se pudo leer la base de datos.',
};
const LOCAL_ONLY = { status: 'local_only', offsite: false };

function overview(scenario: BackupsScenario) {
  const nights = Array.from({ length: NIGHTS }, (_, i) => run(i));
  if (scenario === 'failed') nights[0] = run(0, FAILED);
  if (scenario === 'local-only') nights[0] = run(0, LOCAL_ONLY);
  if (scenario === 'empty') nights.length = 0;
  const nextRun = new Date();
  nextRun.setDate(nextRun.getDate() + 1);
  nextRun.setHours(4, 0, 0, 0);
  const restoreAt = new Date(Date.now() - 28 * 86_400_000);
  return {
    lastRun: nights[0] ?? null,
    lastOkRun: nights.find((night) => night.status === 'ok') ?? null,
    nextRunAt: nextRun.toISOString(),
    lastRestore:
      scenario === 'empty'
        ? null
        : {
            id: 'restore-1',
            at: restoreAt.toISOString(),
            backupRunId: null,
            status: 'ok',
            checks: {},
          },
    history: nights,
  };
}

/** GET /api/backups with fake data for one of the four stories. Register after fakeHostApi. */
export async function fakeBackupsApi(page: Page, scenario: BackupsScenario): Promise<void> {
  await page.route('**/api/backups**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(overview(scenario)),
    }),
  );
}
