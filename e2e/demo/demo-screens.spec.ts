import { expect, test } from '@playwright/test';
import { languageOf, text } from './support/demo-texts.ts';

const SCREENS = [
  { name: 'home', path: '/' },
  { name: 'apps', path: '/apps' },
  { name: 'problems', path: '/problems' },
  { name: 'repairs', path: '/repairs' },
  { name: 'settings', path: '/settings' },
  { name: 'info', path: '/info' },
  { name: 'info-screen', path: '/info/screen/apps' },
  { name: 'info-app', path: '/info/app/nube' },
];

for (const theme of ['light', 'dark'] as const) {
  test(`demo screens render at every viewport in the ${theme} theme`, async ({ page }, info) => {
    const language = languageOf(info);
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    for (const screen of SCREENS) {
      await page.goto(screen.path);
      await expect(page.getByRole('region', { name: text(language, 'demo.regionLabel') })).toBeVisible();
      await expect(page.locator('h1').first()).toBeAttached();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `sideways scroll on ${screen.path}`).toBeLessThanOrEqual(0);
      const shot = `test-results/demo-screens/${info.project.name}-${screen.name}-${theme === 'light' ? 'claro' : 'oscuro'}.png`;
      await page.screenshot({ path: shot, fullPage: true });
    }
  });
}
