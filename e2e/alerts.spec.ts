import { expect, test } from '@playwright/test';
import { demoAlertRules } from '../apps/web/src/demo/data/alerts.ts';
import { fakeHostApi } from './support/fake-host-api.ts';

const THEMES = ['light', 'dark'] as const;

for (const theme of THEMES) {
  test(`Alertas at 375 px in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    await fakeHostApi(page);
    await page.route('**/api/alerts/rules', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(demoAlertRules()),
      }),
    );
    await page.goto('/alerts');
    await expect(page.getByRole('heading', { name: 'Alertas y reglas', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sistema' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
