import type { Page } from '@playwright/test';
import { demoBackups, type BackupsScenario } from '../../apps/web/src/demo/data/backups.ts';

export type { BackupsScenario };

/** GET /api/backups with fake data for one of the four stories. Register after fakeHostApi. */
export async function fakeBackupsApi(page: Page, scenario: BackupsScenario): Promise<void> {
  await page.route('**/api/backups**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(demoBackups(scenario, Date.now())),
    }),
  );
}
