import { expect, test } from '@playwright/test';
import { signIn, signOut } from './support/demo-session.ts';
import { spyOnPage } from './support/demo-spy.ts';
import { languageOf } from './support/demo-texts.ts';

const SCREENS = ['/', '/server', '/apps', '/apps/nube', '/problems', '/timeline', '/alerts', '/backups', '/audit', '/settings'];

test('zero requests leave the demo', async ({ page, context, baseURL }, info) => {
  const language = languageOf(info);
  const spy = spyOnPage(page, context, baseURL ?? '');

  for (const path of SCREENS) {
    await page.goto(path);
    await expect(page.locator('h1').first(), `every screen renders without DEMO_ROUTE_UNKNOWN: ${path}`).toBeAttached();
  }

  await page.goto('/problems');
  await page.locator('a[href^="/problems/"]').first().click();
  await expect(page).toHaveURL(/\/problems\/.+/);
  await expect(page.locator('h1').first()).toBeVisible();

  await signOut(page, language);
  await signIn(page, language);

  expect(spy.foreignRequests, 'requests to another origin').toEqual([]);
  expect(spy.apiRequests, 'requests under /api/ (the simulator answers inside the page)').toEqual([]);
  expect(spy.websockets, 'websockets').toBe(0);
  expect(context.serviceWorkers(), 'service workers').toHaveLength(0);
  expect(spy.serviceWorkers, 'service worker events').toBe(0);
  expect(spy.consoleProblems, 'console warnings and errors').toEqual([]);
  expect(spy.pageErrors, 'page errors').toEqual([]);
  expect([...spy.consoleProblems, ...spy.pageErrors].join('\n')).not.toContain('DEMO_ROUTE_UNKNOWN');
});
