import type { Page } from '@playwright/test';
import { demoAiSettings, demoConnections, demoExplanation } from '../../apps/web/src/demo/data/ai.ts';
import { DEMO_PROBLEM_IDS } from '../../apps/web/src/demo/data/problems.ts';

const json = (body: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

/** The Spanish plain-words explanation of the first demo problem, as the screen shows it. */
export const SIMPLE_TEXT = demoExplanation(DEMO_PROBLEM_IDS[0], 'es').explanation?.simple ?? '';

/** Fake AI calls: one saved Groq key (last 4 only), settings, and a ready explanation. Register after the other fakes. */
export async function fakeAiApi(page: Page): Promise<void> {
  await page.route('**/api/settings/connections', (route) =>
    route.fulfill(json(demoConnections(Date.now()))),
  );
  await page.route('**/api/settings/ai', (route) =>
    route.fulfill(json(demoAiSettings('es', Date.now()))),
  );
  await page.route('**/api/problems/*/explanation**', (route) => {
    const id = route.request().url().split('/').at(-2) ?? '';
    return route.fulfill(json(demoExplanation(id, 'es')));
  });
}
