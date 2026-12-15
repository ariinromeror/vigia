import { expect, test } from '@playwright/test';
import { languageOf, text } from './support/demo-texts.ts';

test('restart with any 6 digits shows success', async ({ page }, info) => {
  test.skip(!['mobile-es', 'desktop-en'].includes(info.project.name), 'one phone and one desktop run is enough');
  const language = languageOf(info);
  await page.goto('/apps/blog');
  await page.getByRole('button', { name: text(language, 'actions.restart.button'), exact: true }).click();
  const dialog = page.getByRole('dialog', { name: text(language, 'actions.restart.title', { app: 'blog' }) });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(text(language, 'actions.codeLabel')).fill('123456');
  await dialog.getByRole('button', { name: text(language, 'actions.restart.confirm', { app: 'blog' }) }).click();
  await expect(page.getByText(text(language, 'actions.restart.done', { app: 'blog' }))).toBeVisible();
});

test('AI explanation shows in both languages', async ({ page }, info) => {
  test.skip(!['desktop-es', 'desktop-en'].includes(info.project.name), 'language switch is the same on every size');
  const language = languageOf(info);
  const other = language === 'es' ? 'en' : 'es';
  await page.goto('/problems');
  await page.locator('a[href^="/problems/"]').first().click();
  const explanation = page.locator('.explain .explain-body').first();
  await expect(explanation).toBeVisible();
  const before = (await explanation.innerText()).trim();
  expect(before.length).toBeGreaterThan(0);

  const region = page.getByRole('region', { name: text(language, 'demo.regionLabel') });
  await region.getByRole('radio', { name: other === 'en' ? 'English' : 'Español' }).click();

  await expect(page.locator('html')).toHaveAttribute('lang', other);
  await expect(async () => {
    const after = (await page.locator('.explain .explain-body').first().innerText()).trim();
    expect(after.length).toBeGreaterThan(0);
    expect(after).not.toBe(before);
  }).toPass();
});

test('home opens with server data and the summary in the page language', async ({ page }, info) => {
  const language = languageOf(info);
  await page.goto('/');
  await expect(page.getByText(language === 'es' ? 'Noche tranquila' : 'Quiet night')).toBeVisible();
  await expect(page.getByText(text(language, 'home.emptyTitle'))).toHaveCount(0, { timeout: 2000 });
});

test('lang in the address wins over the browser language', async ({ page }, info) => {
  const other = languageOf(info) === 'es' ? 'en' : 'es';
  await page.goto(`/?lang=${other}`);
  await expect(page.locator('html')).toHaveAttribute('lang', other);
});
