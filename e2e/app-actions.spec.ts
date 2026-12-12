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
  test(`Code dialog at 375 px in the ${theme} theme`, async ({ page }) => {
    await open(page, theme, '/apps/blog');
    await expect(page.getByRole('button', { name: 'Parar' })).toBeVisible();
    await page.getByRole('button', { name: 'Reiniciar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Reiniciar blog' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Código de 6 cifras')).toBeFocused();
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/code-dialog-${theme}.png` });
    await dialog.getByLabel('Código de 6 cifras').fill('123456');
    await dialog.getByRole('button', { name: 'Reiniciar blog' }).click();
    await expect(page.getByText('Hecho: reiniciaste blog')).toBeVisible();
    await noSidewaysScroll(page);
  });
}

test('escape closes the code dialog', async ({ page }) => {
  await open(page, 'light', '/apps/blog');
  await expect(page.getByRole('button', { name: 'Reiniciar' })).toBeVisible();
  await page.getByRole('button', { name: 'Reiniciar' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
