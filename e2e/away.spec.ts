import { expect, test, type Page } from '@playwright/test';
import type { VisitRecap } from '../packages/shared/src/visit.ts';
import { fakeAiApi } from './support/fake-ai-api.ts';
import { fakeHostApi } from './support/fake-host-api.ts';

const RECAP: VisitRecap = {
  from: '2026-12-19T01:00:00.000Z',
  to: '2026-12-19T09:00:00.000Z',
  downs: 2,
  outages: 1,
  problems: 3,
  backupsOk: 1,
  backupsLocal: 0,
  backupsFailed: 0,
  repaired: 1,
  cameBack: 1,
};

async function answerVisit(page: Page) {
  await page.route('**/api/visit', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ recap: RECAP }),
    }),
  );
}

const LINES = {
  es: ['2 caídas · 1 corte · 3 problemas', '1 copia hecha', '1 reparada · 1 volvió'],
  en: ['2 crashes · 1 outage · 3 problems', '1 backup done', '1 repaired · 1 came back'],
} as const;

for (const language of ['es', 'en'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`each away line fits one line at 320 px in ${language} and ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.addInitScript(
        ([lang, mode]) => {
          localStorage.setItem('vigia.lang', lang ?? 'es');
          localStorage.setItem('vigia.theme', mode ?? 'light');
        },
        [language, theme],
      );
      await fakeHostApi(page);
      await fakeAiApi(page);
      await answerVisit(page);
      await page.goto('/');
      for (const line of LINES[language]) {
        const link = page.getByRole('link', { name: line });
        await expect(link).toBeVisible();
        const span = link.locator('span');
        const lineHeight = await span.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
        const height = await span.evaluate((el) => el.getBoundingClientRect().height);
        expect(height, `"${line}" wraps`).toBeLessThanOrEqual(lineHeight + 1);
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}
