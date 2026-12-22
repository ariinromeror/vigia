import type { Page } from '@playwright/test';
import {
  demoProblemDetail,
  demoProblemEvents,
  demoProblemNote,
  demoProblems,
} from '../../apps/web/src/demo/data/problems.ts';

const json = (body: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

/** Problems list, detail, events and note with fake data. Register after fakeHostApi so these routes win. */
export async function fakeProblemsApi(page: Page): Promise<void> {
  await page.route('**/api/problems**', (route) => {
    const now = Date.now();
    const parts = new URL(route.request().url()).pathname.split('/');
    if (parts.length === 3) {
      const scope = new URL(route.request().url()).searchParams.get('scope') ?? 'real';
      const items = demoProblems(now).filter((problem) => problem.scope === scope);
      return route.fulfill(json({ items, total: items.length, page: 1, pageSize: 20 }));
    }
    const id = parts[3] ?? '';
    if (parts[4] === 'note') return route.fulfill(json(demoProblemNote(id, now)));
    if (parts[4] === 'repair') return route.fulfill(json({ repair: null, repo: 'someone/my-shop' }));
    if (parts[4] === 'events') return route.fulfill(json(demoProblemEvents(id, now)));
    return route.fulfill(json(demoProblemDetail(id, now)));
  });
}
