import { expect, type Page } from '@playwright/test';
import { text } from './demo-texts.ts';

type Language = 'es' | 'en';

/** Opens the menu when it is a drawer (small screens); on wide screens it is always open. */
async function openMenuIfClosed(page: Page, language: Language): Promise<void> {
  const open = page.getByRole('button', { name: text(language, 'menu.open') });
  if (await open.isVisible()) await open.click();
}

export async function signOut(page: Page, language: Language): Promise<void> {
  await openMenuIfClosed(page, language);
  await page.getByRole('button', { name: text(language, 'shell.signOut') }).click();
  await expect(page.getByRole('heading', { name: text(language, 'login.title') })).toBeVisible();
}

/** The demo accepts any user, password and the code 123456. */
export async function signIn(page: Page, language: Language): Promise<void> {
  await page.getByLabel(text(language, 'login.username')).fill('demo');
  await page.getByLabel(text(language, 'login.password'), { exact: true }).fill('demo-password');
  await page.getByLabel(text(language, 'login.code')).fill('123456');
  await page.getByRole('button', { name: text(language, 'login.submit'), exact: true }).click();
  // The home h1 is screen-reader only: attached, never "visible".
  await expect(page.locator('h1').first()).toBeAttached();
  await expect(page.getByLabel(text(language, 'login.username'))).toHaveCount(0);
}
