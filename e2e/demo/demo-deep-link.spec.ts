import { expect, test } from '@playwright/test';
import { languageOf, text } from './support/demo-texts.ts';

test('deep link reload keeps the page', async ({ page }, info) => {
  const language = languageOf(info);
  await page.goto('/problems');
  await page.locator('a[href^="/problems/"]').first().click();
  await expect(page).toHaveURL(/\/problems\/.+/);
  const url = page.url();
  await expect(page.locator('h1').first()).toBeVisible();

  await page.reload();

  expect(page.url()).toBe(url);
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('.explain')).toBeVisible();
  await expect(page.getByText(text(language, 'problemDetail.notFound.title'))).toHaveCount(0);
});
