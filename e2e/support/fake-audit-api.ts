import type { Page } from '@playwright/test';

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const line = (id: string, hours: number, patch: Record<string, unknown>) => ({
  id,
  at: ago(hours),
  actor: 'arin',
  event: 'login.ok',
  kind: 'access',
  target: null,
  detail: {},
  device: 'iPhone',
  result: 'ok',
  ...patch,
});

const ENTRIES = [
  line('1', 0.5, {}),
  line('2', 1, {
    event: 'problem.status',
    kind: 'problem',
    detail: { title: 'El sistema cerró fotos por falta de memoria', to: 'resolved' },
  }),
  line('3', 1.2, { event: 'login.failed', result: 'rejected' }),
  line('4', 6, {
    event: 'maintenance.ended',
    actor: 'vigia',
    device: null,
    kind: 'settings',
    detail: { reason: 'auto', scope: 'all' },
  }),
  line('5', 7, {
    event: 'action.done',
    kind: 'action',
    target: 'web',
    detail: { action: 'restart' },
  }),
  line('6', 30, {
    event: 'rules.changed',
    kind: 'settings',
    detail: { rule: 'temp-high.celsius', from: 85, to: 80 },
  }),
];

/** Audit lines with fake data. Register after fakeHostApi so this route wins. */
export async function fakeAuditApi(page: Page): Promise<void> {
  await page.route('**/api/audit**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ entries: ENTRIES, total: 46, page: 1 }),
    }),
  );
}
