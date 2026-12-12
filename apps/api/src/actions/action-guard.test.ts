import { expect, it } from 'vitest';
import { isProtectedApp } from './action-guard.ts';

it('vigia containers and caddy are protected', () => {
  for (const name of ['vigia-api', 'vigia-db', 'vigia-gatekeeper', 'vigia-worker', 'caddy']) {
    expect(isProtectedApp(name)).toBe(true);
  }
});

it('other apps are not protected', () => {
  for (const name of ['test-app', 'web', 'caddy2', 'my-vigia-app']) {
    expect(isProtectedApp(name)).toBe(false);
  }
});

it('the check ignores case', () => {
  expect(isProtectedApp('VIGIA-DB')).toBe(true);
  expect(isProtectedApp('Caddy')).toBe(true);
});
