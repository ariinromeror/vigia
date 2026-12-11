import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { E2E_PASSWORD, E2E_USERNAME } from './support/credentials.ts';
import { codeForLogin } from './support/totp.ts';

// The e2e server moves its clock one step after each successful login (apps/api/src/e2e-server.ts).
let successfulLogins = 0;

async function fillForm(page: Page, code: string): Promise<void> {
  await page.getByLabel('Usuario').fill(E2E_USERNAME);
  await page.getByLabel('Contraseña', { exact: true }).fill(E2E_PASSWORD);
  await page.getByLabel('Código de 6 cifras').fill(code);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

async function signIn(page: Page): Promise<void> {
  await page.goto('/login');
  await fillForm(page, codeForLogin(successfulLogins));
  // The home h1 is screen-reader only, so it is attached but never "visible".
  await expect(page.getByRole('heading', { name: 'Inicio' })).toBeAttached();
  successfulLogins += 1;
}

test('signing in shows the home screen and the user name in the menu', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect(page.locator('.sidebar-foot').getByText(E2E_USERNAME)).toBeVisible();
});

test('signing out goes back to the sign-in screen', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await signIn(page);
});

test('a wrong code shows the error and keeps the user name', async ({ page }) => {
  await page.goto('/login');
  await fillForm(page, '000000');
  await expect(page.getByRole('alert')).toContainText('No se ha podido entrar');
  await expect(page.getByLabel('Usuario')).toHaveValue(E2E_USERNAME);
});

test('the language switch changes the button text and survives a reload', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('the dark theme is applied and survives a reload', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('radio', { name: 'Oscuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
