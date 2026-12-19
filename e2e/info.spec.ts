import { expect, test, type Page } from '@playwright/test';
import { demoAlertRules } from '../apps/web/src/demo/data/alerts.ts';
import { fakeAiApi } from './support/fake-ai-api.ts';
import { fakeAppsApi } from './support/fake-apps-api.ts';
import { fakeAuditApi } from './support/fake-audit-api.ts';
import { fakeBackupsApi } from './support/fake-backups-api.ts';
import { fakeHostApi } from './support/fake-host-api.ts';
import { fakeProblemsApi } from './support/fake-problems-api.ts';
import { fakeSettingsApi } from './support/fake-settings-api.ts';
import { fakeTimelineApi } from './support/fake-timeline-api.ts';

const SCREENS = [
  { id: 'home', path: '/' },
  { id: 'server', path: '/server' },
  { id: 'apps', path: '/apps' },
  { id: 'problems', path: '/problems' },
  { id: 'timeline', path: '/timeline' },
  { id: 'alerts', path: '/alerts' },
  { id: 'backups', path: '/backups' },
  { id: 'audit', path: '/audit' },
  { id: 'settings', path: '/settings' },
];

async function open(page: Page, language: string, theme: string, path: string) {
  await page.addInitScript(
    ([lang, mode]) => {
      localStorage.setItem('vigia.lang', lang ?? 'es');
      localStorage.setItem('vigia.theme', mode ?? 'light');
    },
    [language, theme],
  );
  await fakeHostApi(page);
  await fakeAiApi(page);
  await fakeProblemsApi(page);
  await fakeAuditApi(page);
  await fakeTimelineApi(page);
  await fakeSettingsApi(page);
  await fakeBackupsApi(page, 'healthy');
  await fakeAppsApi(page);
  await page.route('**/api/alerts/rules', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(demoAlertRules()) }),
  );
  await page.goto(path);
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const width of [375, 1280]) {
  for (const { id, path } of SCREENS) {
    test(`the help button of ${id} opens its topic and Back returns at ${String(width)} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page, 'es', 'light', path);
      await page.getByRole('link', { name: /^Ayuda: / }).click();
      await expect(page).toHaveURL(new RegExp(`/info/screen/${id}$`));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(path === '/' ? '/$' : `${path}$`));
    });
  }
}

test('the help button is not shown inside Info', async ({ page }) => {
  await open(page, 'es', 'light', '/info');
  await expect(page.getByRole('heading', { name: 'Info', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Ayuda: / })).toHaveCount(0);
});

const PAGES = ['/info', '/info/screen/apps', '/info/app/nube'];
for (const language of ['es', 'en'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Info has no sideways scroll at every width in ${language} and ${theme}`, async ({ page }) => {
      test.setTimeout(90_000);
      const consoleErrors: string[] = [];
      page.on('console', (message) => {
        if (/Content Security Policy/i.test(message.text())) consoleErrors.push(message.text());
      });
      await open(page, language, theme, '/info');
      for (const width of [320, 375, 768, 1024, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        for (const path of PAGES) {
          await page.goto(path);
          await expect(page.locator('main h1, main p.info-title').first()).toBeVisible();
          await noSidewaysScroll(page);
        }
      }
      expect(consoleErrors).toEqual([]);
    });
  }
}

test('a topic can be read with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'es', 'light', '/info');
  const link = page.getByRole('link', { name: 'Apps', exact: true }).last();
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/info\/screen\/apps$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Apps' })).toBeFocused();
});
