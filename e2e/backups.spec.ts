import { expect, test, type Page } from '@playwright/test';
import { fakeBackupsApi, type BackupsScenario } from './support/fake-backups-api.ts';
import { fakeHostApi } from './support/fake-host-api.ts';

const THEMES = ['light', 'dark'] as const;
const SHOTS = process.env['VIGIA_SHOTS'];

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function open(page: Page, scenario: BackupsScenario, theme: string, url = '/backups') {
  await page.addInitScript((value) => {
    localStorage.setItem('vigia.theme', value);
  }, theme);
  await fakeHostApi(page);
  await fakeBackupsApi(page, scenario);
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Copias', level: 1 })).toBeVisible();
}

for (const theme of THEMES) {
  test(`Backups up to date at 375 px in the ${theme} theme`, async ({ page }) => {
    await open(page, 'healthy', theme);
    await expect(page.getByText('Al día')).toBeVisible();
    await expect(page.getByText('Sí, cifrada')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Últimas 30 noches' })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/backups-${theme}.png`, fullPage: true });
  });

  test(`Backups failed last night at 375 px in the ${theme} theme`, async ({ page }) => {
    await open(page, 'failed', theme);
    await expect(page.getByText('Falló anoche')).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('La copia de anoche no se hizo');
    await expect(page.getByText('Última copia buena')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver el problema' })).toBeVisible();
    await noSidewaysScroll(page);
    if (SHOTS)
      await page.screenshot({ path: `${SHOTS}/backups-failed-${theme}.png`, fullPage: true });
  });
}

test('Backups kept on the server only say so', async ({ page }) => {
  await open(page, 'local-only', 'light');
  await expect(page.locator('.badge', { hasText: 'Solo en el servidor' })).toBeVisible();
  await expect(page.getByText('No: solo en el servidor')).toBeVisible();
  await noSidewaysScroll(page);
});

test('Backups with no copies yet explain what happens tonight', async ({ page }) => {
  await open(page, 'empty', 'light');
  await expect(page.getByText('Aún no hay copias')).toBeVisible();
  await expect(page.getByRole('tablist')).toHaveCount(0);
  await noSidewaysScroll(page);
});

test('Backups history tab lists the copies kept on the server', async ({ page }) => {
  await open(page, 'healthy', 'light');
  await page.getByRole('tab', { name: 'Historial' }).click();
  await expect(page).toHaveURL(/tab=history/);
  await expect(
    page.getByRole('heading', { name: 'Copias guardadas en el servidor' }),
  ).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(15);
  await expect(page.getByText('1–14 de 14 copias')).toBeVisible();
  await noSidewaysScroll(page);
});
