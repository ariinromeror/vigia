import { expect, test, type Page } from '@playwright/test';
import { fakeAiApi } from './support/fake-ai-api.ts';
import { fakeHostApi } from './support/fake-host-api.ts';

async function openMenuIfClosed(page: Page) {
  const open = page.getByRole('button', { name: 'Abrir menú' });
  // Wait for the page to show either the button (phone) or the menu itself (desktop) before deciding.
  await open.or(page.locator('#menu')).first().waitFor();
  if (await open.isVisible()) await open.click();
}

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** "rgb(15, 18, 21)" as [15, 18, 21]. */
const channels = (color: string) => (color.match(/\d+/g) ?? []).map(Number);

for (const viewport of [
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
]) {
  test(`language and theme change from the menu and stay after a reload at ${String(viewport.width)} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await fakeHostApi(page);
  await fakeAiApi(page);
    await page.goto('/');
    await openMenuIfClosed(page);
    // The menu changes its own name with the language, so it is found by its id.
    const menu = page.locator('#menu');
    await menu.getByRole('radio', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    // The menu of a phone stays open while the person changes things.
    await expect(menu.getByRole('radio', { name: 'Dark' })).toBeVisible();
    await menu.getByRole('radio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('the selectors show without scrolling on a phone turned sideways', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await fakeHostApi(page);
  await fakeAiApi(page);
  await page.goto('/');
  await openMenuIfClosed(page);
  await expect(page.getByRole('radiogroup', { name: 'Idioma' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('radiogroup', { name: 'Tema' })).toBeInViewport({ ratio: 1 });
});

test('the colours move softly: halfway at 400 ms, final at 1100 ms', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fakeHostApi(page);
  await fakeAiApi(page);
  await page.goto('/');
  const start = channels(await background(page));
  await page.getByRole('radio', { name: 'Oscuro' }).click();
  await page.waitForTimeout(400);
  const middle = channels(await background(page));
  expect(middle[0]).toBeGreaterThan(15);
  expect(middle[0]).toBeLessThan(start[0] ?? 255);
  await page.waitForTimeout(700);
  expect(channels(await background(page))).toEqual([15, 18, 21]);
  await expect(page.locator('html')).not.toHaveClass(/theme-fade/);
});

test('with reduced motion the theme changes at once and nothing is animated', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await fakeHostApi(page);
  await fakeAiApi(page);
  await page.goto('/');
  await page.getByRole('radio', { name: 'Oscuro' }).click();
  expect(channels(await background(page))).toEqual([15, 18, 21]);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
