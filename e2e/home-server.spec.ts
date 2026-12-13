import { expect, test } from '@playwright/test';
import { fakeAiApi } from './support/fake-ai-api.ts';
import { fakeHostApi } from './support/fake-host-api.ts';

const THEMES = ['light', 'dark'] as const;
const SCREENS = [
  { path: '/', heading: 'Inicio' },
  { path: '/server', heading: 'Servidor' },
] as const;

for (const theme of THEMES) {
  for (const screen of SCREENS) {
    test(`${screen.heading} at 375 px has no sideways scroll in the ${theme} theme`, async ({
      page,
    }) => {
      await page.addInitScript((value) => {
        localStorage.setItem('vigia.theme', value);
      }, theme);
      await fakeHostApi(page);
      await fakeAiApi(page);
      await page.goto(screen.path);
      if (screen.path === '/') await expect(page.getByText('Noche tranquila')).toBeVisible();
      await expect(page.getByRole('heading', { name: screen.heading, level: 1 })).toBeAttached();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator('.time-chart canvas, .time-chart .u-over').first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}

test('the Servidor period control loads the 7 d history', async ({ page }) => {
  await fakeHostApi(page);
  await page.goto('/server');
  const request = page.waitForRequest((req) => req.url().includes('/api/metrics/host?range=7d'));
  await page.getByRole('radio', { name: '7 d' }).click();
  await request;
});
