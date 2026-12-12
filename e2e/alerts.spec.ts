import { expect, test } from '@playwright/test';
import { fakeHostApi } from './support/fake-host-api.ts';

const THEMES = ['light', 'dark'] as const;

const rules = [
  ['power-loss', { silenceMin: 30 }],
  ['battery-low', { limitPct: 20, silenceMin: 15 }],
  ['app-down', { loopRestarts: 3, loopWindowMin: 10, silenceMin: 30 }],
  ['problem-new', { silenceMin: 60 }],
  ['memory-high', { limitPct: 90, forMin: 5, silenceMin: 30 }],
  ['disk-high', { limitPct: 85, silenceMin: 360 }],
  ['temp-high', { limitC: 80, forMin: 2, silenceMin: 30 }],
  ['gatekeeper-silent', { forMin: 2, silenceMin: 30 }],
  ['panel-heavy', { limitMb: 500, forMin: 10, silenceMin: 360 }],
  ['expiry', { certDays: 14, domainDays: 30, silenceMin: 1440 }],
  ['updates', { days: 3, silenceMin: 1440 }],
  ['trends', { pct: 30, silenceMin: 10080 }],
  ['panel-login', { silenceMin: 0 }],
  ['login-failed', { limit: 5, windowMin: 10, silenceMin: 30 }],
  ['ssh-login', { silenceMin: 0 }],
  ['ssh-failed', { limit: 5, windowMin: 10, silenceMin: 30 }],
  ['tailscale-device', { silenceMin: 0 }],
  ['action-done', { silenceMin: 30 }],
].map(([id, params]) => ({ id, enabled: id !== 'action-done', params }));

for (const theme of THEMES) {
  test(`Alertas at 375 px in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('vigia.theme', value);
    }, theme);
    await fakeHostApi(page);
    await page.route('**/api/alerts/rules', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(rules),
      }),
    );
    await page.goto('/alerts');
    await expect(page.getByRole('heading', { name: 'Alertas y reglas', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sistema' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
