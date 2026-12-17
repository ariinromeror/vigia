import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { AppsPage } from './apps-page.tsx';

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

const RENDER_CHECK = {
  id: '7',
  name: 'tienda-demo',
  url: 'https://tienda-demo.onrender.com',
  kind: 'render',
  appName: 'tienda-demo',
  intervalS: 3600,
  timeoutS: 30,
  enabled: true,
};
const UPTIME = (status: string) => ({
  pct24h: 100,
  pct7d: 100,
  pct30d: 100,
  days: [],
  last: { checkId: '7', at: '2030-01-01T00:00:00Z', status, httpCode: 200, durationMs: 50 },
});

function renderApps(options: { apps?: AppInfo[]; routes?: MockRoutes; live?: AppInfo[] }) {
  mockApi({
    'GET /api/apps': () => ({
      status: options.apps ? 200 : 503,
      body: options.apps
        ? { snapshot: { at: 'x', apps: options.apps }, receivedAt: 'x' }
        : { error: 'NO_DATA' },
    }),
    'GET /api/checks': () => ({ status: 200, body: [] }),
    ...options.routes,
  });
  const client = fakeLiveClient();
  render(
    <LiveContext value={client}>
      <MemoryRouter>
        <AppsPage />
      </MemoryRouter>
    </LiveContext>,
  );
  if (options.live) {
    act(() => {
      client.push('apps', { type: 'apps', data: { at: 'x', apps: options.live ?? [] } });
    });
  }
}

/** The cell of one app: the whole row is its link. */
async function rowOf(name: string): Promise<HTMLElement> {
  const label = await screen.findByText(name, { selector: '.box-row-name' });
  return label.closest('a') as HTMLElement;
}
const shownNames = () =>
  [...document.querySelectorAll('.box-row-name')].map((name) => name.textContent);
const inBox = (group: string, patch = {}) => ({ card: { ...DEFAULT_APP_CARD, group, ...patch } });

it('apps list marks restarting app', async () => {
  renderApps({ apps: [app('nube', { state: 'restarting' })] });
  const row = await rowOf('nube');
  expect(within(row).getByText('Reiniciándose')).toBeInTheDocument();
  expect(within(row).getByText('—')).toBeInTheDocument();
  expect(within(row).queryByText('Parada')).not.toBeInTheDocument();
});

it('render row shows asleep as Dormida not Caída, in the box of outside webs', async () => {
  renderApps({
    apps: [],
    routes: {
      'GET /api/checks': () => ({ status: 200, body: [RENDER_CHECK] }),
      'GET /api/apps/tienda-demo/uptime': () => ({ status: 200, body: UPTIME('asleep') }),
    },
  });
  const row = await rowOf('tienda-demo');
  expect(await within(row).findByText('Dormida')).toBeInTheDocument();
  expect(within(row).queryByText('Caída')).not.toBeInTheDocument();
  expect(within(row).getByText('tienda-demo.onrender.com')).toBeInTheDocument();
  const box = screen.getByRole('region', { name: 'Webs fuera del servidor' });
  expect(within(box).getByText('1 app')).toBeInTheDocument();
  expect(within(box).queryByText('Sin datos de gasto')).not.toBeInTheDocument();
});

it('a web without a result is not called stopped', async () => {
  renderApps({
    apps: [],
    routes: { 'GET /api/checks': () => ({ status: 200, body: [RENDER_CHECK] }) },
  });
  const box = await screen.findByRole('region', { name: 'Webs fuera del servidor' });
  expect(within(box).getAllByText('Sin comprobar')).toHaveLength(2);
  expect(within(box).queryByText('Parada')).not.toBeInTheDocument();
});

it('shows one box per group with its status and total usage', async () => {
  const mb = 1024 ** 2;
  renderApps({
    apps: [
      app('api', { ...inBox('Vigía', { kind: 'panel' }), memBytes: 200 * mb, cpuPct: 2.4 }),
      app('sample', { ...inBox('Vigía', { kind: 'test' }), memBytes: 12 * mb, cpuPct: 0.4 }),
      app('nube', { ...inBox('Casa'), state: 'restarting' }),
      app('copias'),
    ],
  });
  await rowOf('api');
  const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(titles).toEqual(['Casa', 'Vigía', 'Sin clasificar']);
  const vigia = screen.getByRole('region', { name: 'Vigía' });
  expect(within(vigia).getByText('212 MB · 3 % CPU')).toBeInTheDocument();
  expect(within(vigia).getByText('2 apps')).toBeInTheDocument();
  expect(within(vigia).getByText('Todo bien')).toBeInTheDocument();
  expect(within(await rowOf('sample')).getByText('prueba')).toBeInTheDocument();
  expect(within(await rowOf('api')).queryByText('prueba')).not.toBeInTheDocument();
  const casa = screen.getByRole('region', { name: 'Casa' });
  expect(within(casa).getByText('Atención')).toBeInTheDocument();
  expect(within(casa).getByText('Sin datos de gasto')).toBeInTheDocument();
});

it('shows the card name with the container name under it, and measuring at first', async () => {
  renderApps({ apps: [app('vigia-api-1', inBox('Vigía', { name: 'Vigía API' }))] });
  const row = await rowOf('Vigía API');
  expect(within(row).getByText('vigia-api-1')).toBeVisible();
  expect(within(row).getByText('midiendo…')).toBeInTheDocument();
  expect(row).toHaveAttribute('href', '/apps/vigia-api-1');
});

it('a box with memory but no processor figure yet shows the memory alone', async () => {
  renderApps({ apps: [app('nube', { ...inBox('Casa'), memBytes: 50 * 1024 ** 2 })] });
  await rowOf('nube');
  const box = screen.getByRole('region', { name: 'Casa' });
  expect(box.querySelector('.box-spend')).toHaveTextContent(/^50 MB$/);
});

it('apps list puts problems first and links rows to the detail', async () => {
  renderApps({ apps: [app('alfa'), app('rota', { health: 'unhealthy' })] });
  await rowOf('rota');
  expect(shownNames()).toEqual(['rota', 'alfa']);
  expect(await rowOf('rota')).toHaveAttribute('href', '/apps/rota');
});

it('live data replaces the fallback list', async () => {
  renderApps({ apps: [app('vieja')], live: [app('nueva')] });
  expect(await rowOf('nueva')).toBeInTheDocument();
  expect(shownNames()).toEqual(['nueva']);
});

it('search filters by name, image or box and shows the empty state', async () => {
  renderApps({
    apps: [app('nube', { image: 'nextcloud:29', ...inBox('Casa') }), app('caddy', inBox('Red'))],
  });
  await rowOf('nube');
  const search = screen.getByRole('searchbox', { name: 'Buscar' });
  await userEvent.type(search, 'nextcloud');
  expect(shownNames()).toEqual(['nube']);
  await userEvent.clear(search);
  await userEvent.type(search, 'red');
  expect(shownNames()).toEqual(['caddy']);
  expect(screen.queryByRole('region', { name: 'Casa' })).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('1 de 2 apps');
  await userEvent.clear(search);
  await userEvent.type(search, 'plex');
  expect(screen.getByText('Ninguna app coincide con «plex»')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Borrar la búsqueda' }));
  expect(shownNames()).toHaveLength(2);
});

it('says there is no app data yet when the server has not reported', async () => {
  renderApps({});
  expect(await screen.findByText('Aún no hay datos de las apps')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Añadir web' })).toBeInTheDocument();
});

it('shows the error state with retry when the list cannot be read', async () => {
  renderApps({ routes: { 'GET /api/apps': () => ({ status: 500, body: {} }) } });
  expect(await screen.findByRole('alert')).toHaveTextContent('No se puede leer la lista de apps');
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
});
