import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; manifest-src 'self'; worker-src 'self'";

let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

describe.each(['/', '/api/health'])('security headers on %s', (url) => {
  it('sets the full header set', async () => {
    const res = await t.app.inject({ method: 'GET', url });
    expect(res.headers['content-security-policy']).toBe(CSP);
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
  });
});

describe('cache-control', () => {
  it('is no-store on the API only', async () => {
    const api = await t.app.inject({ method: 'GET', url: '/api/health' });
    const root = await t.app.inject({ method: 'GET', url: '/' });
    expect(api.headers['cache-control']).toBe('no-store');
    expect(root.headers['cache-control']).not.toBe('no-store');
  });
});

describe('pwa headers', () => {
  it('csp allows same-origin worker and manifest', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/api/health' });
    const csp = String(res.headers['content-security-policy']);
    expect(csp).toContain("manifest-src 'self'");
    expect(csp).toContain("worker-src 'self'");
  });

  it('sw.js is not cached', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/sw.js' });
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.headers['service-worker-allowed']).toBe('/');
  });
});
