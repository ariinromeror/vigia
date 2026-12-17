import { expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo, type WebCheck } from '@vigia/shared';
import { buildAppBoxes } from './build-app-boxes.ts';
import { buildAppRows, filterAppRows } from './build-app-rows.ts';

function app(name: string, group: string | null, patch: Partial<AppInfo> = {}): AppInfo {
  return {
    name,
    image: `${name}:1`,
    state: 'running',
    health: 'none',
    manageable: true,
    restartCount: 0,
    startedAt: null,
    cpuPct: null,
    memBytes: null,
    card: { ...DEFAULT_APP_CARD, group },
    ...patch,
  };
}

const WEB: WebCheck = {
  id: '1',
  name: 'tienda-demo',
  url: 'https://tienda-demo.example.com',
  kind: 'render',
  appName: 'tienda-demo',
  intervalS: 3600,
  timeoutS: 30,
  enabled: true,
};

const boxes = (apps: AppInfo[], checks: WebCheck[] = []) =>
  buildAppBoxes(buildAppRows(apps, checks, {}));

it('groups apps by box, with unclassified and webs apart', () => {
  const result = boxes([app('a', 'Casa'), app('b', 'Casa'), app('copias', null)], [WEB]);
  expect(result.map((b) => b.id)).toEqual(['group:Casa', 'unclassified', 'webs']);
  expect(result.map((b) => b.key)).toEqual([
    { type: 'group', name: 'Casa' },
    { type: 'unclassified' },
    { type: 'webs' },
  ]);
  expect(result[0]?.rows.map((r) => r.name)).toEqual(['a', 'b']);
});

it('the box shows its worst status', () => {
  const [box] = boxes([app('a', 'Casa'), app('b', 'Casa', { state: 'restarting' })]);
  expect(box?.tone).toBe('warn');
});

it('a stopped one-shot app does not grey its box', () => {
  const [mixed] = boxes([app('a', 'Vigía'), app('migrate', 'Vigía', { state: 'exited' })]);
  expect(mixed?.tone).toBe('ok');
  const [stopped] = boxes([app('migrate', 'Vigía', { state: 'exited' })]);
  expect(stopped?.tone).toBe('none');
});

it('adds up the usage of the apps that have a figure', () => {
  const [box] = boxes([
    app('a', 'Casa', { memBytes: 100, cpuPct: 1.5 }),
    app('b', 'Casa', { memBytes: 50, cpuPct: 2 }),
    app('c', 'Casa'),
  ]);
  expect(box).toMatchObject({ memBytes: 150, cpuPct: 3.5 });
});

it('a box without any figure has no usage', () => {
  const [box] = boxes([app('a', 'Casa')]);
  expect(box).toMatchObject({ memBytes: null, cpuPct: null });
});

it('orders boxes: problems first, then by title, unclassified and webs last', () => {
  const result = boxes(
    [
      app('a', 'Zona'),
      app('b', 'Beta'),
      app('c', 'Alfa', { state: 'exited' }),
      app('d', 'Roto', { health: 'unhealthy' }),
      app('e', 'Gira', { state: 'restarting' }),
      app('f', null, { health: 'unhealthy' }),
    ],
    [WEB],
  );
  expect(result.map((b) => b.id)).toEqual([
    'group:Roto',
    'group:Gira',
    'group:Alfa',
    'group:Beta',
    'group:Zona',
    'unclassified',
    'webs',
  ]);
});

it('orders the apps of a box: problems first, then by name', () => {
  const [box] = boxes([
    app('zeta', 'Casa', { state: 'restarting' }),
    app('beta', 'Casa', { state: 'exited' }),
    app('alfa', 'Casa'),
    app('rota', 'Casa', { health: 'unhealthy' }),
  ]);
  expect(box?.rows.map((r) => r.name)).toEqual(['rota', 'zeta', 'alfa', 'beta']);
});

it('picks the icon: shield for panel boxes, help, globe or box', () => {
  const panel = app('api', 'Vigía', { card: { ...DEFAULT_APP_CARD, group: 'Vigía', kind: 'panel' } });
  const result = boxes([panel, app('a', 'Casa'), app('copias', null)], [WEB]);
  expect(Object.fromEntries(result.map((b) => [b.id, b.icon]))).toEqual({
    'group:Vigía': 'shield',
    'group:Casa': 'box',
    unclassified: 'help',
    webs: 'globe',
  });
});

it('a box emptied by the search does not show', () => {
  const rows = buildAppRows([app('nube', 'Casa'), app('caddy', 'Red')], [], {});
  expect(buildAppBoxes(filterAppRows(rows, 'nube')).map((b) => b.id)).toEqual(['group:Casa']);
});
