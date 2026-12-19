import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { E2E_PASSWORD, E2E_USERNAME } from './support/credentials.ts';
import { codeFromServerClock } from './support/totp.ts';

async function fillForm(page: Page, code: string): Promise<void> {
  await page.getByLabel('Usuario').fill(E2E_USERNAME);
  await page.getByLabel('Contraseña', { exact: true }).fill(E2E_PASSWORD);
  await page.getByLabel('Código de 6 cifras').fill(code);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

async function signIn(page: Page): Promise<void> {
  await page.goto('/login');
  await fillForm(page, await codeFromServerClock(page.request));
  // The home h1 is screen-reader only, so it is attached but never "visible".
  await expect(page.getByRole('heading', { name: 'Inicio' })).toBeAttached();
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
  await expect(page.getByRole('heading', { name: 'Vigía' })).toBeVisible();
  await signIn(page);
});

test('a wrong code shows the error and keeps the user name', async ({ page }) => {
  await page.goto('/login');
  await fillForm(page, '000000');
  await expect(page.getByRole('alert')).toContainText('No se ha podido entrar');
  await expect(page.getByLabel('Usuario')).toHaveValue(E2E_USERNAME);
});

test('the language button changes the button text and survives a reload', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('the lamp switches to the dark theme, which survives a reload', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

const SIZES = [
  [320, 568],
  [360, 740],
  [375, 812],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1920, 1080],
] as const;

for (const theme of ['light', 'dark'] as const) {
  test(`the login fits every size (${theme})`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await page.goto('/login');
      await expect(page.getByRole('heading', { name: 'Vigía' })).toBeVisible();
      const where = `${String(width)}x${String(height)} ${theme}`;
      const page_ = await page.evaluate(() => ({
        sideways: document.documentElement.scrollWidth - window.innerWidth,
        height: document.documentElement.scrollHeight,
      }));
      expect(page_.sideways, `sideways scroll at ${where}`).toBeLessThanOrEqual(0);
      for (const target of [
        page.getByRole('heading', { name: 'Vigía' }),
        page.getByRole('button', { name: 'Entrar', exact: true }),
      ]) {
        const box = await target.boundingBox();
        expect(box, `box at ${where}`).not.toBeNull();
        expect(box?.x ?? -1, `left at ${where}`).toBeGreaterThanOrEqual(0);
        expect(box?.y ?? -1, `top at ${where}`).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0), `right at ${where}`).toBeLessThanOrEqual(width);
        expect((box?.y ?? 0) + (box?.height ?? 0), `bottom at ${where}`).toBeLessThanOrEqual(
          page_.height,
        );
      }
    }
  });
}

test('a notice and three errors never cut the form', async ({ page }) => {
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'locked', retryAfterSeconds: 600 }),
    }),
  );
  for (const [width, height] of [
    [844, 390],
    [768, 600],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/login');
    await fillForm(page, '123456');
    await expect(page.getByRole('alert')).toContainText('Acceso bloqueado');
    await page.getByLabel('Usuario').fill('');
    await page.getByLabel('Contraseña', { exact: true }).fill('');
    await page.getByLabel('Código de 6 cifras').fill('');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText('Escribe tu usuario.')).toBeVisible();
    await expect(page.getByText('Escribe tu contraseña.')).toBeVisible();
    await expect(page.getByText('Escribe las 6 cifras de tu app de códigos.')).toBeVisible();
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    const title = await page.getByRole('heading', { name: 'Vigía' }).boundingBox();
    expect(
      title?.y ?? -1,
      `title top at ${String(width)}x${String(height)}`,
    ).toBeGreaterThanOrEqual(0);
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const enter = await page.getByRole('button', { name: 'Entrar', exact: true }).boundingBox();
    expect(
      (enter?.y ?? 0) + (enter?.height ?? 0),
      `button bottom at ${String(width)}x${String(height)}`,
    ).toBeLessThanOrEqual(height);
    expect(enter?.y ?? -1).toBeGreaterThanOrEqual(0);
  }
});

test('the light login shows at once, with no fade in from dark', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('vigia.theme', 'light');
  });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Vigía' })).toBeVisible();
  const fades = await page.evaluate(
    () => document.getAnimations().filter((animation) => animation instanceof CSSTransition).length,
  );
  expect(fades).toBe(0);
});

test('the keyboard reaches everything in order', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Vigía' })).toBeVisible();
  const order = [
    page.getByRole('button', { name: 'English' }),
    page.getByRole('button', { name: 'Cambiar a modo oscuro' }),
    page.getByLabel('Usuario'),
    page.getByLabel('Contraseña', { exact: true }),
    page.getByRole('button', { name: 'Ver contraseña' }),
    page.getByLabel('Código de 6 cifras'),
    page.getByRole('button', { name: 'Entrar', exact: true }),
  ];
  for (const stop of order) {
    await page.keyboard.press('Tab');
    await expect(stop).toBeFocused();
  }
});

test('with reduced motion nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('the login breaks no security rule', async ({ page }) => {
  const messages: string[] = [];
  page.on('console', (message) => messages.push(message.text()));
  await page.goto('/login');
  await page.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await page
    .getByRole('button', { name: 'Ver contraseña' })
    .or(page.getByRole('button', { name: 'Show password' }))
    .click();
  expect(messages.filter((text) => text.includes('Content Security Policy'))).toEqual([]);
});
