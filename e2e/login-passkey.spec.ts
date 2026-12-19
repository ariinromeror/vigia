import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { E2E_PASSWORD, E2E_PORT, E2E_USERNAME } from './support/credentials.ts';
import { codeFromServerClock } from './support/totp.ts';
import { addVirtualKey, type VirtualKey } from './support/virtual-key.ts';

// The three tests share one page and one virtual device (the key lives in the device), so they
// run one after another. The last one leaves the server without keys, as the other specs expect.
test.describe.configure({ mode: 'serial' });

let context: BrowserContext;
let page: Page;
let key: VirtualKey;

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({
    baseURL: `http://localhost:${String(E2E_PORT)}`,
    viewport: { width: 375, height: 812 },
    locale: 'es-ES',
  });
  page = await context.newPage();
  key = await addVirtualKey(page, context);
});

test.afterAll(async () => {
  await key.remove();
  await context.close();
});

const faceButton = () => page.getByRole('button', { name: /Entrar.*Face ID o huella/ });
const section = () => page.getByRole('region', { name: 'Entrada' });
const home = () => page.getByRole('heading', { name: 'Inicio' });

async function freshCode(): Promise<string> {
  return codeFromServerClock(context.request);
}

async function signInWithPassword(): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Usuario').fill(E2E_USERNAME);
  await page.getByLabel('Contraseña', { exact: true }).fill(E2E_PASSWORD);
  await page.getByLabel('Código de 6 cifras').fill(await freshCode());
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(home()).toBeAttached();
}

async function addThisDevice(): Promise<void> {
  await page.goto('/settings');
  await section().getByRole('button', { name: 'Añadir este aparato' }).click();
  await page.getByLabel('Código de 6 cifras').fill(await freshCode());
  await page.getByRole('dialog').getByRole('button', { name: 'Añadir este aparato' }).click();
  await page.getByRole('button', { name: 'Usar cara o huella' }).click();
  await expect(section().getByRole('list')).toContainText('Añadido el');
}

async function signOut(): Promise<void> {
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page.getByRole('heading', { name: 'Vigía' })).toBeVisible();
}

test('add this device, sign out and come back with the face', async () => {
  await signInWithPassword();
  await addThisDevice();
  await signOut();
  await faceButton().click();
  await expect(home()).toBeAttached();
  await page.goto('/settings');
  await expect(section().getByRole('list')).toContainText('Es el que estás usando');
});

test('a face that fails offers password and code', async () => {
  await signOut();
  await key.setVerified(false);
  await faceButton().click();
  await expect(page.getByRole('alert')).toContainText('No se ha podido comprobar tu cara o huella');
  await page.getByRole('button', { name: 'Usar contraseña y código' }).click();
  await expect(page.getByLabel('Usuario')).toBeFocused();
  await key.setVerified(true);
});

test('removing the device in use signs it out and the login asks for the password', async () => {
  await page.goto('/login');
  await faceButton().click();
  await expect(home()).toBeAttached();
  await page.goto('/settings');
  await section().getByRole('button', { name: /^Quitar / }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('tu sesión se cerrará ahora');
  await dialog.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByLabel('Usuario')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Usar Face ID o huella' })).toHaveCount(0);
});

test('closing all sessions from one browser signs the other one out', async ({ browser }) => {
  const other = await browser.newContext({ baseURL: `http://localhost:${String(E2E_PORT)}`, locale: 'es-ES' });
  const otherPage = await other.newPage();
  try {
    await otherPage.goto('/login');
    await otherPage.getByLabel('Usuario').fill(E2E_USERNAME);
    await otherPage.getByLabel('Contraseña', { exact: true }).fill(E2E_PASSWORD);
    await otherPage.getByLabel('Código de 6 cifras').fill(await codeFromServerClock(other.request));
    await otherPage.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(otherPage.getByRole('heading', { name: 'Inicio' })).toBeAttached();

    await signInWithPassword();
    await page.goto('/settings');
    await section().getByRole('button', { name: 'Cerrar todas las sesiones' }).click();
    await page.getByLabel('Código de 6 cifras').fill(await freshCode());
    await page.getByRole('dialog').getByRole('button', { name: 'Cerrar todas las sesiones' }).click();
    await expect(section().getByRole('status')).toContainText('Se ha cerrado 1 sesión.');

    await otherPage.goto('/settings');
    await expect(otherPage).toHaveURL(/\/login/);
    await page.goto('/settings');
    await expect(section()).toBeVisible();
  } finally {
    await other.close();
  }
});
