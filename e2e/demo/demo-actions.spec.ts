import { expect, test } from '@playwright/test';
import { signOut } from './support/demo-session.ts';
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

test('the face button signs in at once, with no device asked', async ({ page }, info) => {
  test.skip(!['mobile-es', 'desktop-en'].includes(info.project.name), 'one phone and one desktop run is enough');
  const language = languageOf(info);
  await page.goto('/');
  await signOut(page, language);
  await page.locator('[data-face]').click();
  await expect(page.locator('h1').first()).toBeAttached();
  await expect(page.locator('[data-face]')).toHaveCount(0);
});

test('adding a device with any 6 digits lists it, and removing it takes it away', async ({ page }, info) => {
  test.skip(!['mobile-es', 'desktop-en'].includes(info.project.name), 'one phone and one desktop run is enough');
  const language = languageOf(info);
  await page.goto('/settings');
  const section = page.getByRole('region', { name: text(language, 'settings.access.title') });
  await expect(section.getByRole('list')).toContainText('iPhone');
  await section.getByRole('button', { name: text(language, 'settings.access.add'), exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(text(language, 'actions.codeLabel')).fill('123456');
  await dialog.getByRole('button', { name: text(language, 'settings.access.add'), exact: true }).click();
  await page.getByRole('button', { name: text(language, 'settings.access.use') }).click();
  await expect(section.getByRole('listitem')).toHaveCount(2);
  const added = section.getByRole('listitem').nth(1);
  await added.getByRole('button').click();
  await page.getByRole('alertdialog').getByRole('button', { name: text(language, 'settings.devices.remove'), exact: true }).click();
  await expect(section.getByRole('listitem')).toHaveCount(1);
});

test('approving a repair in the demo shows the dialog and answers as if it worked', async ({ page }, info) => {
  test.skip(!['mobile-es', 'desktop-en'].includes(info.project.name), 'one phone and one desktop run is enough');
  const language = languageOf(info);
  await page.goto('/repairs');
  await page.getByRole('button', { name: text(language, 'repairs.approve'), exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(text(language, 'actions.codeLabel')).fill('123456');
  await dialog.getByRole('button', { name: text(language, 'repairs.confirm.restart', { app: 'blog' }) }).click();
  await expect(dialog).toHaveCount(0);
});

test('a resolved problem has no repair buttons', async ({ page }, info) => {
  test.skip(!['mobile-es', 'desktop-en'].includes(info.project.name), 'one phone and one desktop run is enough');
  const language = languageOf(info);
  await page.goto('/problems/00000000-0000-4000-8000-000000000002');
  await expect(page.locator('.explain .explain-body').first()).toBeVisible();
  await expect(page.getByRole('region', { name: text(language, 'problemDetail.repair.bar') })).toHaveCount(0);
});

test('the repair button opens nothing and says so', async ({ page, context }, info) => {
  test.skip(!['mobile-es', 'desktop-en'].includes(info.project.name), 'one phone and one desktop run is enough');
  const language = languageOf(info);
  await page.goto('/problems/00000000-0000-4000-8000-000000000001');
  const fix = page.getByRole('link', { name: text(language, 'problemDetail.repair.fix') });
  await expect(fix).toBeVisible();
  const url = page.url();
  await fix.click();
  await expect(page.getByText(text(language, 'repairs.command.demo'))).toBeVisible();
  expect(page.url()).toBe(url);
  expect(context.pages()).toHaveLength(1);
});

test('home counts the running apps', async ({ page }, info) => {
  const language = languageOf(info);
  await page.goto('/');
  const tile = page.locator('.kpi', { has: page.getByText(text(language, 'home.kpi.apps'), { exact: true }) });
  await expect(tile.locator('.kpi-value')).toHaveText(`3 ${text(language, 'home.kpi.appsOf', { total: '5' })}`);
  await expect(page.getByText(text(language, 'home.kpi.appsNone'))).toHaveCount(0);
});
