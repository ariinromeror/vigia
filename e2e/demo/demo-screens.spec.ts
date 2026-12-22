import { expect, test } from '@playwright/test';
import { DEMO_SCREENS } from './support/demo-paths.ts';
import { languageOf, text } from './support/demo-texts.ts';

for (const theme of ['light', 'dark'] as const) {
  test(`demo screens render at every viewport in the ${theme} theme`, async ({ page }, info) => {
    test.setTimeout(90_000);
    const language = languageOf(info);
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    for (const screen of DEMO_SCREENS) {
      await page.goto(screen.path);
      await expect(page.getByRole('region', { name: text(language, 'demo.regionLabel') })).toBeVisible();
      await expect(page.locator('h1').first()).toBeAttached();
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `sideways scroll on ${screen.path}`).toBeLessThanOrEqual(0);
      const shot = `test-results/demo-screens/${info.project.name}-${screen.name}-${theme === 'light' ? 'claro' : 'oscuro'}.png`;
      await page.screenshot({ path: shot, fullPage: true });
    }
  });
}
