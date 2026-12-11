import { expect, test, type Page } from '@playwright/test';
import { fakeAppsApi } from './support/fake-apps-api.ts';
import { fakeHostApi } from './support/fake-host-api.ts';

const THEMES = ['light', 'dark'] as const;
const SHOTS = process.env['VIGIA_SHOTS'];

async function open(page: Page, theme: string, path: string) {
  await page.addInitScript((value) => {
    localStorage.setItem('vigia.theme', value);
  }, theme);
  await fakeHostApi(page);
  await fakeAppsApi(page);
  await page.goto(path);
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const theme of THEMES) {
  test(`Apps list at 375 px in the ${theme} theme`, async ({ page }) => {
    await open(page, theme, '/apps');
    await expect(page.getByRole('heading', { name: 'Apps', level: 1 })).toBeVisible();
    await expect(page.getByText('En Render')).toBeVisible();
    await expect(page.getByText('Dormida').first()).toBeVisible();
    await expect(page.getByText('Reiniciándose')).toBeVisible();
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/apps-${theme}.png`, fullPage: true });
  });

  test(`App detail at 375 px in the ${theme} theme`, async ({ page }) => {
    await open(page, theme, '/apps/nube');
    await expect(page.getByRole('heading', { name: 'nube', level: 1 })).toBeVisible();
    await expect(page.getByText('worker restarted')).toBeVisible();
    await expect(page.getByRole('button', { name: /reiniciar|parar/i })).toHaveCount(0);
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/detail-${theme}.png`, fullPage: true });
  });

  test(`Render detail and add-web form at 375 px in the ${theme} theme`, async ({ page }) => {
    await open(page, theme, '/apps/tienda-demo');
    await expect(page.getByText('Dormida').first()).toBeVisible();
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/render-${theme}.png`, fullPage: true });
    await page.goto('/apps');
    await page.getByRole('button', { name: 'Añadir web' }).click();
    await expect(page.getByRole('dialog', { name: 'Añadir web' })).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/form-${theme}.png` });
  });
}

test('deleting a web asks naming it', async ({ page }) => {
  await open(page, 'light', '/apps/tienda-demo');
  await page.getByRole('button', { name: 'Borrar web' }).click();
  await expect(page.getByRole('alertdialog', { name: /tienda-demo/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Borrar tienda-demo' })).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/delete.png` });
});

test('Apps list at 1280 px keeps its table inside the page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'light', '/apps');
  await expect(page.getByText('En Render')).toBeVisible();
  await noSidewaysScroll(page);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/apps-wide.png`, fullPage: true });
  await page.goto('/apps/tienda-demo');
  await expect(page.getByText('Comprobación web')).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/render-wide.png`, fullPage: true });
});
