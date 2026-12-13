import { expect, test, type Page } from '@playwright/test';
import { E2E_SETUP_CODE } from './support/credentials.ts';
import { codeForSecret } from './support/totp.ts';

// These tests run in order against one server that starts with no user (project "setup").
test.describe.configure({ mode: 'serial' });

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test('a wrong install code shows the error and keeps what was typed', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/setup$/);
  await page.getByLabel('Código de instalación', { exact: true }).fill('ZZZZ-ZZZZ-ZZZZ');
  await page.getByRole('button', { name: 'Comprobar código' }).click();
  await expect(page.getByRole('alert')).toContainText('Ese código no es correcto');
  await expect(page.getByLabel('Código de instalación', { exact: true })).toHaveValue('ZZZZ-ZZZZ-ZZZZ');
  await noSidewaysScroll(page);
});

test('the wizard goes from the code to the open panel and then closes for good', async ({ page }) => {
  await page.goto('/setup');
  await page.getByLabel('Código de instalación', { exact: true }).fill(E2E_SETUP_CODE.toLowerCase().replaceAll('-', ' '));
  await page.getByRole('button', { name: 'Comprobar código' }).click();

  await expect(page.getByRole('heading', { name: 'Esta es la dirección de tu panel' })).toBeVisible();
  await expect(page.getByText('panel.example.test')).toBeVisible();
  await page.getByRole('button', { name: 'Es correcta, seguir' }).click();

  await page.getByLabel('Usuario', { exact: true }).fill('primera');
  await page.getByLabel('Contraseña', { exact: true }).fill('una-clave-larga-123'); // gitleaks:allow
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: 'Seguir', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Activa el código de 6 cifras' })).toBeVisible();
  await expect(page.locator('.qr svg')).toBeVisible();
  const secret = (await page.locator('.secret').innerText()).trim();
  await noSidewaysScroll(page);
  await page.getByLabel('Código que muestra la app').fill(codeForSecret(secret));
  await page.getByRole('button', { name: 'Comprobar y seguir' }).click();

  await expect(page.getByRole('heading', { name: 'Conecta una clave de IA' })).toBeVisible();
  await page.getByRole('button', { name: 'Saltar este paso' }).click();
  await expect(page.getByRole('heading', { name: 'Avisos en este móvil' })).toBeVisible();
  await page.getByRole('button', { name: 'Saltar este paso' }).click();
  await expect(page.getByRole('heading', { name: 'Vigilante externo' })).toBeVisible();
  await page.getByRole('button', { name: 'Saltar este paso' }).click();

  await expect(page.getByRole('heading', { name: 'Todo listo' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: 'Entrar al panel' }).click();
  await expect(page.getByRole('heading', { name: 'Inicio' })).toBeAttached();

  // Over: the wizard never opens again.
  await page.goto('/setup');
  await expect(page).not.toHaveURL(/\/setup$/);
});

test('with the setup over, a new visit to /login shows the login', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
});
