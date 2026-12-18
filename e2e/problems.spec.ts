import { expect, test, type Page } from '@playwright/test';
import { fakeHostApi } from './support/fake-host-api.ts';
import { fakeProblemsApi } from './support/fake-problems-api.ts';

const THEMES = ['light', 'dark'] as const;
const SHOTS = process.env['VIGIA_SHOTS'];

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const theme of THEMES) {
  test(`Problems list at 375 px in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    await fakeHostApi(page);
    await fakeProblemsApi(page);
    await page.goto('/problems');
    await expect(page.getByRole('heading', { name: 'Problemas', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Memoria alta en nube' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Entradas por SSH fallidas' })).toBeVisible();
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/problems-${theme}.png`, fullPage: true });
  });
}

test('The real list leaves out the quiet groups and each group is one click away', async ({ page }) => {
  await fakeHostApi(page);
  await fakeProblemsApi(page);
  await page.goto('/problems');
  await expect(page.getByRole('link', { name: 'Memoria alta en nube' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Faltan miniaturas en el blog' })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Callados' }).click();
  const row = page.getByRole('row').filter({ hasText: 'Faltan miniaturas en el blog' });
  await expect(row).toBeVisible();
  await expect(row.getByText('callado')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Memoria alta en nube' })).toHaveCount(0);
  await noSidewaysScroll(page);
});
