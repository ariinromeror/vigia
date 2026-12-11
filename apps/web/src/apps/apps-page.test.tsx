import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import type { AppInfo } from '@vigia/shared';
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

it('apps list marks restarting app', async () => {
  renderApps({ apps: [app('nube', { state: 'restarting' })] });
  const row = (await screen.findByRole('link', { name: 'nube' })).closest('tr');
  expect(within(row as HTMLElement).getByText('Reiniciándose')).toBeInTheDocument();
  expect(within(row as HTMLElement).queryByText('Parada')).not.toBeInTheDocument();
});

it('render row shows asleep as Dormida not Caída', async () => {
  renderApps({
    apps: [],
    routes: {
      'GET /api/checks': () => ({ status: 200, body: [RENDER_CHECK] }),
      'GET /api/apps/tienda-demo/uptime': () => ({ status: 200, body: UPTIME('asleep') }),
    },
  });
  const row = (await screen.findByRole('link', { name: 'tienda-demo' })).closest('tr');
  expect(await within(row as HTMLElement).findByText('Dormida')).toBeInTheDocument();
  expect(within(row as HTMLElement).queryByText('Caída')).not.toBeInTheDocument();
  expect(within(row as HTMLElement).getByText('En Render')).toBeInTheDocument();
});

it('apps list puts problems first and links rows to the detail', async () => {
  renderApps({ apps: [app('alfa'), app('rota', { health: 'unhealthy' })] });
  const links = await screen.findAllByRole('link');
  expect(links.map((l) => l.textContent)).toEqual(['rota', 'alfa']);
  expect(links[0]).toHaveAttribute('href', '/apps/rota');
});

it('live data replaces the fallback list', async () => {
  renderApps({ apps: [app('vieja')], live: [app('nueva')] });
  expect(await screen.findByRole('link', { name: 'nueva' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'vieja' })).not.toBeInTheDocument();
});

it('search filters by name or image and shows the empty state', async () => {
  renderApps({ apps: [app('nube', { image: 'nextcloud:29' }), app('caddy')] });
  await screen.findByRole('link', { name: 'nube' });
  await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'nextcloud');
  expect(screen.queryByRole('link', { name: 'caddy' })).not.toBeInTheDocument();
  await userEvent.clear(screen.getByRole('searchbox', { name: 'Buscar' }));
  await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'plex');
  expect(screen.getByText('Ninguna app coincide con «plex»')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Borrar la búsqueda' }));
  expect(screen.getByRole('link', { name: 'caddy' })).toBeInTheDocument();
});

it('shows the error state with retry when there is no data', async () => {
  renderApps({});
  expect(await screen.findByRole('alert')).toHaveTextContent('No se puede leer la lista de apps');
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Añadir web' })).toBeInTheDocument();
});
