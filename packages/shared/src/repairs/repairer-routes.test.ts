import { describe, expect, it } from 'vitest';
import { REPAIRER_PREFIX, REPAIRER_ROUTES } from './repairer-routes.ts';

describe('repairer routes', () => {
  it('lives under one prefix and nowhere else', () => {
    expect(REPAIRER_PREFIX).toBe('/api/repairer/');
    for (const r of REPAIRER_ROUTES) expect(r.url.startsWith(REPAIRER_PREFIX)).toBe(true);
  });

  it('never lists approve, run, settings or key routes', () => {
    const urls = REPAIRER_ROUTES.map((r) => r.url).join(' ');
    expect(urls).not.toMatch(/approve|actions|settings|keys/);
  });

  it('has no route twice', () => {
    const lines = REPAIRER_ROUTES.map((r) => `${r.method} ${r.url}`);
    expect(new Set(lines).size).toBe(lines.length);
  });
});
