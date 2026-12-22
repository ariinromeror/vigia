import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CARD } from '@vigia/shared';
import { demoApps, demoAppLogLine, demoUptime, demoWebChecks } from './apps.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);

describe('demo apps', () => {
  it('apps are generic and started in the past', () => {
    const { apps, at } = demoApps(NOW);
    expect(at).toBe(new Date(NOW).toISOString());
    expect(apps.map((app) => app.name)).toEqual(['caddy', 'nube', 'blog', 'copias', 'sample-app']);
    for (const app of apps) expect(Date.parse(app.startedAt ?? '')).toBeLessThan(NOW);
  });

  it('the cards fill two boxes of real apps, one test app and one without card', () => {
    const cards = Object.fromEntries(demoApps(NOW).apps.map((app) => [app.name, app.card]));
    expect(cards['caddy']).toMatchObject({ group: 'Red', kind: 'real' });
    expect(cards['sample-app']).toMatchObject({ group: 'Vigía', kind: 'test' });
    expect(cards['copias']).toEqual(DEFAULT_APP_CARD);
    for (const name of ['nube', 'blog']) {
      expect(cards[name]).toMatchObject({ group: 'Casa', kind: 'real' });
      expect(cards[name]?.aboutEs).toBeTruthy();
      expect(cards[name]?.aboutEn).toBeTruthy();
    }
  });

  it('the group names follow the language', () => {
    const groups = (lang: 'es' | 'en') => [...new Set(demoApps(NOW, lang).apps.map((app) => app.card.group))];
    expect(groups('es')).toEqual(expect.arrayContaining(['Red', 'Casa']));
    expect(groups('en')).toEqual(expect.arrayContaining(['Network', 'Home']));
  });

  it('a stopped app spends nothing', () => {
    const stopped = demoApps(NOW).apps.find((app) => app.state === 'exited');
    expect(stopped).toMatchObject({ cpuPct: null, memBytes: null });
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
