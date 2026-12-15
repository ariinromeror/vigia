import { describe, expect, it } from 'vitest';
import { demoApps, demoAppLogLine, demoUptime, demoWebChecks } from './apps.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);

describe('demo apps', () => {
  it('apps are generic and started in the past', () => {
    const { apps, at } = demoApps(NOW);
    expect(at).toBe(new Date(NOW).toISOString());
    expect(apps.map((app) => app.name)).toEqual(['caddy', 'nube', 'blog', 'copias', 'sample-app']);
    for (const app of apps) expect(Date.parse(app.startedAt ?? '')).toBeLessThan(NOW);
  });

  it('the web check watches the render site', () => {
    expect(demoWebChecks()).toHaveLength(1);
    expect(demoWebChecks()[0]?.name).toBe('tienda-demo');
  });

  it('the render site is asleep and a container is up', () => {
    expect(demoUptime('tienda-demo', NOW).last.status).toBe('asleep');
    expect(demoUptime('nube', NOW).last.status).toBe('up');
  });

  it('uptime has 30 days ending today', () => {
    const { days } = demoUptime('nube', NOW);
    expect(days).toHaveLength(30);
    expect(days.at(-1)?.date).toBe('2026-12-14');
  });

  it('the log line is stamped with now', () => {
    expect(demoAppLogLine(NOW)).toEqual({
      at: new Date(NOW).toISOString(),
      stream: 'stderr',
      text: 'worker restarted',
    });
  });
});
