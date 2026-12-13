import { expect, test } from '@playwright/test';
import { fakeHostApi } from './support/fake-host-api.ts';
import { fakeSettingsApi } from './support/fake-settings-api.ts';

// Regression: the code dialog used to sit inside the key form, so the browser sent the
// outer form (the page reloaded to /settings?) and the key was never saved.
test('Saving an AI key sends it and does not reload the page', async ({ page }) => {
  await fakeHostApi(page);
  await fakeSettingsApi(page);
  await page.route('**/api/settings/connections', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/settings/ai', (route) =>
    route.fulfill({ json: { language: 'es', summaryEnabled: false } }),
  );
  const saved: string[] = [];
  await page.route('**/api/settings/connections/groq', (route) => {
    saved.push(route.request().method());
    return route.fulfill({
      json: { provider: 'groq', last4: '1234', updatedAt: '2026-12-13T10:00:00.000Z' },
    });
  });
  await page.goto('/settings');
  await page.getByLabel('Pega la clave').first().fill('gsk_test1234');
  await page.getByRole('button', { name: 'Guardar clave' }).first().click();
  await page.getByLabel('Código de 6 cifras').fill('123456');
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar clave' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(saved).toEqual(['PUT']);
  expect(page.url()).not.toContain('?');
});
