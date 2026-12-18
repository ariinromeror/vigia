import { expect, test, type Page } from '@playwright/test';
import { fakeHostApi } from './support/fake-host-api.ts';
import { fakeAiApi } from './support/fake-ai-api.ts';
import { fakeSettingsApi } from './support/fake-settings-api.ts';

const THEMES = ['light', 'dark'] as const;
const SHOTS = process.env['VIGIA_SHOTS'];

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const theme of THEMES) {
  test(`Ajustes at 375 px in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    await fakeHostApi(page);
    await fakeSettingsApi(page);
    await fakeAiApi(page);
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Ajustes', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Notificaciones' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Conexiones' })).toBeVisible();
    await expect(page.getByText('termina en 4f2a')).toBeVisible();
    await expect(page.getByRole('switch', { name: 'Resumen diario' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Mantenimiento' })).toBeVisible();
    await expect(page.getByText('Los avisos de seguridad sí llegan')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Reglas de ruido' })).toBeVisible();
    await expect(page.getByText('WARN thumbnail * missing*')).toBeVisible();
    await expect(page.getByText(/Ha callado 333 veces/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aprobar seleccionadas' })).toBeDisabled();
    await noSidewaysScroll(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/settings-${theme}.png`, fullPage: true });
  });
}

test('The manifest is served as JSON and names the app', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/json/);
  const manifest = (await response.json()) as { name: string };
  expect(manifest.name).toBe('Vigía');
});

test('The service worker is javascript and never cached', async ({ request }) => {
  const response = await request.get('/sw.js');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/javascript/);
  expect(response.headers()['cache-control']).toContain('no-cache');
});
