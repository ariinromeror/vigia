import type { Page } from '@playwright/test';
import { DEMO_AUDIT_TOTAL, demoAudit } from '../../apps/web/src/demo/data/audit.ts';

/** Audit lines with fake data. Register after fakeHostApi so this route wins. */
export async function fakeAuditApi(page: Page): Promise<void> {
  await page.route('**/api/audit**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ entries: demoAudit(Date.now()), total: DEMO_AUDIT_TOTAL, page: 1 }),
    }),
  );
}
