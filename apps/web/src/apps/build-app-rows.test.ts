import { expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo, type CheckStatus, type WebCheck } from '@vigia/shared';
import { buildAppRows, type AppRow, filterAppRows } from './build-app-rows.ts';

function app(name: string, patch: Partial<AppInfo> = {}): AppInfo {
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
    card: DEFAULT_APP_CARD,
    ...patch,
  };
}

function check(patch: Partial<WebCheck>): WebCheck {
  return {
    id: '1',
    name: 'web',
    url: 'https://web.example.com',
    kind: 'container',
    appName: null,
    intervalS: 60,
    timeoutS: 10,
    enabled: true,
    ...patch,
  };
}

function checkKeyOf(rows: AppRow[], name: string) {
  const row = rows.find((r) => r.name === name);
  return row?.kind === 'container' ? row.checkKey : undefined;
}

const NO_STATUS: Record<string, CheckStatus | null> = {};

it('apps list marks restarting app', () => {
  const [row] = buildAppRows([app('nube', { state: 'restarting' })], [], NO_STATUS);
  expect(row?.statusKey).toBe('restarting');
  expect(row?.tone).toBe('warn');
});

it('apps list marks exited app as stopped and unhealthy running app as problem', () => {
  const rows = buildAppRows(
    [app('a', { state: 'exited' }), app('b', { health: 'unhealthy' })],
    [],
    NO_STATUS,
  );
  expect(rows.find((r) => r.name === 'a')?.statusKey).toBe('stopped');
  expect(rows.find((r) => r.name === 'b')?.statusKey).toBe('unhealthy');
});

it('render row shows asleep as Dormida not Caída', () => {
  const render = check({ id: '2', name: 'tienda-demo', kind: 'render', appName: 'tienda-demo' });
  const [row] = buildAppRows([], [render], { 'tienda-demo': 'asleep' });
  expect(row?.kind).toBe('render');
  expect(row?.statusKey).toBe('asleep');
  expect(row?.tone).toBe('info');
});

it('render row without result is unknown', () => {
  const render = check({ id: '2', name: 'x', kind: 'render', appName: 'x' });
  expect(buildAppRows([], [render], { x: null })[0]?.statusKey).toBe('unknown');
});

it('apps list puts problems first', () => {
  const render = check({ id: '2', name: 'blog', kind: 'render', appName: 'blog' });
  const rows = buildAppRows(
    [
      app('zeta'),
      app('alfa'),
      app('parada', { state: 'exited' }),
      app('rota', { health: 'unhealthy' }),
      app('reinicia', { state: 'restarting' }),
    ],
    [render],
    { blog: 'down' },
  );
  expect(rows.map((r) => r.name)).toEqual(['blog', 'rota', 'reinicia', 'parada', 'alfa', 'zeta']);
});

it('container check status comes from the check with the same appName', () => {
  const web = check({ appName: 'nube' });
  const rows = buildAppRows([app('nube'), app('otra')], [web], { nube: 'down' });
  expect(checkKeyOf(rows, 'nube')).toBe('down');
  expect(checkKeyOf(rows, 'otra')).toBe('none');
});

it('search filters by name or image', () => {
  const rows = buildAppRows(
    [app('nube', { image: 'nextcloud:29' }), app('caddy', { image: 'caddy:2' })],
    [],
    NO_STATUS,
  );
  expect(filterAppRows(rows, 'NUBE').map((r) => r.name)).toEqual(['nube']);
  expect(filterAppRows(rows, 'nextcloud').map((r) => r.name)).toEqual(['nube']);
  expect(filterAppRows(rows, '  ')).toHaveLength(2);
});

const card = (patch: Partial<AppInfo['card']>): AppInfo['card'] => ({ ...DEFAULT_APP_CARD, ...patch });

it('a row takes the name, box and kind of its card', () => {
  const rows = buildAppRows(
    [app('vigia-api-1', { card: card({ name: 'Vigía API', group: 'Vigía', kind: 'panel' }) })],
    [],
    NO_STATUS,
  );
  expect(rows[0]).toMatchObject({ displayName: 'Vigía API', group: 'Vigía', appKind: 'panel' });
});

it('a row without card name shows the container name', () => {
  const [row] = buildAppRows([app('copias')], [], NO_STATUS);
  expect(row).toMatchObject({ displayName: 'copias', group: null, appKind: 'real' });
});

it('apps are ordered by the name on screen', () => {
  const rows = buildAppRows(
    [app('a-1', { card: card({ name: 'Zeta' }) }), app('z-1', { card: card({ name: 'Alfa' }) })],
    [],
    NO_STATUS,
  );
  expect(rows.map((r) => r.displayName)).toEqual(['Alfa', 'Zeta']);
});

it('search also matches the name on screen and the box', () => {
  const rows = buildAppRows(
    [app('n1', { card: card({ name: 'Nube', group: 'Casa' }) }), app('caddy')],
    [],
    NO_STATUS,
  );
  expect(filterAppRows(rows, 'nube').map((r) => r.name)).toEqual(['n1']);
  expect(filterAppRows(rows, 'casa').map((r) => r.name)).toEqual(['n1']);
  expect(filterAppRows(rows, 'n1').map((r) => r.name)).toEqual(['n1']);
});
