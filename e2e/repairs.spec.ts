import { expect, test, type Page } from '@playwright/test';
import { fakeHostApi } from './support/fake-host-api.ts';
import { fakeRepairsApi } from './support/fake-repairs-api.ts';

const SIZES = [
  { name: '320', width: 320, height: 700 },
  { name: '375', width: 375, height: 812 },
  { name: 'landscape', width: 844, height: 390 },
  { name: '1280', width: 1280, height: 800 },
];
const TITLE = { es: 'Reparador', en: 'Repairer' } as const;
const WAITING = { es: 'Esperando tu sí', en: 'Waiting for your yes' } as const;
const DEEP = { es: 'Revisión a fondo', en: 'Deep review' } as const;
const APPROVE = { es: 'Aprobar', en: 'Approve' } as const;
const SHOTS = process.env['VIGIA_SHOTS'];

async function open(page: Page, language: 'es' | 'en', theme: string, mode: 'full' | 'empty' | 'error' = 'full') {
  await page.addInitScript(
    ([lang, mode2]) => {
      localStorage.setItem('vigia.lang', lang ?? 'es');
      localStorage.setItem('vigia.theme', mode2 ?? 'light');
    },
    [language, theme],
  );
  await fakeHostApi(page);
  const fake = await fakeRepairsApi(page, mode);
  const policy: string[] = [];
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) policy.push(message.text());
  });
  await page.goto('/repairs');
  await expect(page.getByRole('heading', { name: TITLE[language], level: 1 })).toBeVisible();
  return { fake, policy };
}

for (const size of SIZES) {
  for (const language of ['es', 'en'] as const) {
    for (const theme of ['light', 'dark'] as const) {
      test(`Reparador at ${size.name} px in ${language} and ${theme}: nothing scrolls sideways, no policy warnings`, async ({ page }) => {
        await page.setViewportSize({ width: size.width, height: size.height });
        const { policy } = await open(page, language, theme);
        await expect(page.getByRole('heading', { name: WAITING[language] })).toBeVisible();
        await expect(page.getByRole('button', { name: APPROVE[language], exact: true })).toBeVisible();
        await expect(page.getByRole('link', { name: DEEP[language] })).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        expect(policy).toEqual([]);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/repairs-${size.name}-${language}-${theme}.png`, fullPage: true });
      });
    }
  }
}

test('Reparador on the first day says there are no repairs yet', async ({ page }) => {
  await open(page, 'es', 'light', 'empty');
  await expect(page.getByText('Nada espera tu sí')).toBeVisible();
  await expect(page.getByText('Aún no hay reparaciones').first()).toBeVisible();
});

test('Reparador that cannot load offers Reintentar', async ({ page }) => {
  await open(page, 'es', 'light', 'error');
  await expect(page.getByRole('alert')).toContainText('No se pudo cargar el Reparador');
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
});

test('with the keyboard: Tab reaches Aprobar, the dialog keeps the focus inside and Escape gives it back', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { fake } = await open(page, 'es', 'light');
  const approve = page.getByRole('button', { name: 'Aprobar', exact: true });
  for (let i = 0; i < 60 && !(await approve.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
  await expect(approve).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Código de 6 cifras')).toBeFocused();
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(approve).toBeFocused();
  expect(fake.approvals).toEqual([]);
});

test('approving from the screen sends the six digits', async ({ page }) => {
  const { fake } = await open(page, 'es', 'light');
  await page.getByRole('button', { name: 'Aprobar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Código de 6 cifras').fill('123456');
  await dialog.getByRole('button', { name: 'Aprobar y reiniciar sample-app' }).click();
  await expect(dialog).toHaveCount(0);
  expect(fake.approvals).toEqual([{ code: '123456' }]);
});
