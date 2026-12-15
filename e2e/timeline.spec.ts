import { expect, test, type Page } from '@playwright/test';
import { fakeHostApi } from './support/fake-host-api.ts';
import { fakeTimelineApi } from './support/fake-timeline-api.ts';

const THEMES = ['light', 'dark'] as const;
const SHOTS = process.env['VIGIA_SHOTS'];

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const theme of THEMES) {
  test(`Timeline at 375 px in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    await fakeHostApi(page);
    await fakeTimelineApi(page);
    await page.goto('/timeline');
    await expect(page.getByRole('heading', { name: 'Línea de tiempo', level: 1 })).toBeVisible();
    await expect(page.getByText('Sin internet en casa.')).toBeVisible();
    await expect(page.getByRole('link', { name: /Memoria alta en nube/ })).toBeVisible();
    await expect(page.getByText('Entrada de deploy por SSH')).toBeVisible();
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/timeline-${theme}.png`, fullPage: true });
  });
}
