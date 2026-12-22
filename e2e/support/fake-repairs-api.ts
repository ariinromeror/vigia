import type { Page } from '@playwright/test';
import { demoProposals, demoRepairHistory, demoScoreboard, demoToRepair } from '../../apps/web/src/demo/data/repairs.ts';

const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

export interface RepairsFake {
  /** The bodies the page sent to approve a proposal. */
  approvals: unknown[];
}

/** Answers the Reparador calls with the demo data. `empty` gives the first-day screen; `error` makes the load fail. */
export async function fakeRepairsApi(page: Page, mode: 'full' | 'empty' | 'error' = 'full'): Promise<RepairsFake> {
  const fake: RepairsFake = { approvals: [] };
  const now = Date.now();
  const full = mode === 'full';
  await page.route('**/api/repairs/scoreboard', (route) =>
    route.fulfill(mode === 'error' ? json({ error: 'X' }, 500) : json(full ? demoScoreboard() : { found: 0, repaired: 0, meanMs: null })),
  );
  await page.route('**/api/repairs/proposals?**', (route) => route.fulfill(json({ items: full ? demoProposals(now) : [] })));
  await page.route('**/api/repairs?**', (route) => {
    const history = new URL(route.request().url()).searchParams.get('section') === 'history';
    return route.fulfill(json({ items: !full ? [] : history ? demoRepairHistory(now) : demoToRepair(now) }));
  });
  await page.route('**/api/repairs/proposals/*/approve', (route) => {
    fake.approvals.push(route.request().postDataJSON());
    return route.fulfill(json({ ...(demoProposals(now)[0] ?? {}), status: 'done' }));
  });
  return fake;
}
