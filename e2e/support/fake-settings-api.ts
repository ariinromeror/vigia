import type { Page } from '@playwright/test';
import { demoNoiseRules } from '../../apps/web/src/demo/data/noise-rules.ts';
import { demoPasskeys } from '../../apps/web/src/demo/data/passkeys.ts';
import {
  demoMaintenance,
  demoNotifySettings,
  demoPushDevices,
} from '../../apps/web/src/demo/data/settings.ts';

const json = (body: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

/** Answers the Ajustes screen calls with fake data. Register after fakeHostApi. */
export async function fakeSettingsApi(page: Page): Promise<void> {
  await page.route('**/api/settings/notify', (route) => route.fulfill(json(demoNotifySettings())));
  await page.route('**/api/push/subscriptions', (route) => route.fulfill(json(demoPushDevices())));
  await page.route('**/api/passkeys', (route) =>
    route.fulfill(json({ items: demoPasskeys(Date.now()) })),
  );
  await page.route('**/api/settings/repairer-keys', (route) => route.fulfill(json({ items: [] })));
  await page.route('**/api/maintenance', (route) => route.fulfill(json(demoMaintenance())));
  await page.route('**/api/noise-rules', (route) =>
    route.fulfill(json({ items: demoNoiseRules(Date.now()) })),
  );
}
