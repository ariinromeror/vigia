import type { Page } from '@playwright/test';
import { demoTimeline } from '../../apps/web/src/demo/data/timeline.ts';

/** Timeline events with fake data. Register after fakeHostApi so this route wins. */
export async function fakeTimelineApi(page: Page): Promise<void> {
  await page.route('**/api/timeline**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ events: demoTimeline(Date.now()), truncated: false }),
    }),
  );
}
