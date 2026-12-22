import { expect, test, type Page } from '@playwright/test';
import { fakeAiApi, SIMPLE_TEXT } from './support/fake-ai-api.ts';
import { fakeHostApi } from './support/fake-host-api.ts';
import { fakeProblemsApi } from './support/fake-problems-api.ts';

const THEMES = ['light', 'dark'] as const;
const SHOTS = process.env['VIGIA_SHOTS'];
const ID = '00000000-0000-4000-8000-000000000001';

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const theme of THEMES) {
  test(`Problem detail at 375 px in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    await fakeHostApi(page);
    await fakeProblemsApi(page);
    await fakeAiApi(page);
    await page.goto(`/problems/${ID}`);
    await expect(
      page.getByRole('heading', { name: 'Memoria alta en nube', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Marcar como resuelto' })).toBeVisible();
    await expect(page.getByText('Pasó después de subir las fotos del viaje.')).toBeVisible();
    await expect(page.getByText('Esto escribiste la última vez')).toBeVisible();
    await expect(page.getByText(SIMPLE_TEXT)).toBeVisible();
    await page.getByRole('radio', { name: 'Versión técnica' }).click();
    await expect(page.getByText(/cron\.php/)).toBeVisible();
    await noSidewaysScroll(page);
    if (SHOTS)
      await page.screenshot({ path: `${SHOTS}/problem-detail-${theme}.png`, fullPage: true });
  });
}

for (const width of [375, 1280]) {
  test(`Problem detail at ${String(width)} px shows the repair buttons in view`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await fakeHostApi(page);
    await fakeProblemsApi(page);
    await fakeAiApi(page);
    await page.goto(`/problems/${ID}`);
    await expect(page.getByRole('link', { name: 'Reparar con Claude' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copiar texto' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Dejar para reparar' })).toBeVisible();
    await noSidewaysScroll(page);
  });
}
