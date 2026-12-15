import { expect, test, type Page } from '@playwright/test';
import { fakeAuditApi } from './support/fake-audit-api.ts';
import { fakeHostApi } from './support/fake-host-api.ts';

const THEMES = ['light', 'dark'] as const;
const SHOTS = process.env['VIGIA_SHOTS'];

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const theme of THEMES) {
  test(`Audit at 375 px in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    await fakeHostApi(page);
    await fakeAuditApi(page);
    await page.goto('/audit');
    await expect(page.getByRole('heading', { name: 'Auditoría', level: 1 })).toBeVisible();
    await expect(page.getByText('Reinició la app blog, con código')).toBeVisible();
    await expect(
      page.getByText('Terminó el mantenimiento de todo el servidor (fin automático)'),
    ).toBeVisible();
    await expect(page.getByText('1–10 de 46 líneas')).toBeVisible();
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/audit-${theme}.png`, fullPage: true });
  });
}

test('Audit at 1280 px has no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fakeHostApi(page);
  await fakeAuditApi(page);
  await page.goto('/audit');
  await expect(page.getByRole('heading', { name: 'Auditoría', level: 1 })).toBeVisible();
  await expect(page.getByText('1–10 de 46 líneas')).toBeVisible();
  await noSidewaysScroll(page);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/audit-1280.png`, fullPage: true });
});
