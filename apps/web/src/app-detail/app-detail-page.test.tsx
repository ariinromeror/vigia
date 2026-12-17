import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, it, vi } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { listBody, problem } from '../problems/problem-fixture.ts';
import { AppDetailPage } from './app-detail-page.tsx';

const NUBE: AppInfo = {
  name: 'nube',
  image: 'nextcloud:29',
  state: 'running',
  health: 'none',
  manageable: true,
  restartCount: 2,
  startedAt: '2030-01-01T00:00:00Z',
  cpuPct: 12,
  memBytes: 1024 ** 3,
  card: DEFAULT_APP_CARD,
};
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
function days(downAt = 29) {
  return Array.from({ length: 30 }, (_, n) => ({
    date: `2030-01-${String(n + 1).padStart(2, '0')}`,
    status: n === downAt ? 'down' : n < 3 ? 'none' : 'up',
    downMinutes: n === downAt ? 86 : 0,
  }));
}
const UPTIME = (status: string) => ({
  pct24h: 100,
  pct7d: 99.5,
  pct30d: null,
  days: days(),
  last: { checkId: '7', at: '2030-01-30T10:00:00Z', status, httpCode: 200, durationMs: 240 },
});

function renderDetail(name: string, routes: MockRoutes = {}, client = fakeLiveClient()) {
  mockApi({
    'GET /api/apps': () => ({
      status: 200,
      body: { snapshot: { at: 'x', apps: [NUBE] }, receivedAt: 'x' },
    }),
    'GET /api/checks': () => ({ status: 200, body: [] }),
    'GET /api/problems?app=nube&status=open': () => ({ status: 200, body: listBody([]) }),
    ...routes,
  });
  const view = render(
    <LiveContext value={client}>
      <MemoryRouter initialEntries={[`/apps/${name}`]}>
        <Routes>
          <Route path="apps/:name" element={<AppDetailPage />} />
        </Routes>
      </MemoryRouter>
    </LiveContext>,
  );
  return { client, ...view };
}

it('detail of unknown app shows not found', async () => {
  renderDetail('fantasma');
  expect(await screen.findByText('No existe una app llamada «fantasma»')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver todas las apps' })).toHaveAttribute('href', '/apps');
});

it('container detail shows current figures and a back link', async () => {
  renderDetail('nube');
  expect(await screen.findByRole('heading', { name: 'nube' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '‹ Apps' })).toHaveAttribute('href', '/apps');
  expect(screen.getByText('Funciona')).toBeInTheDocument();
  expect(screen.getByText('12 %')).toBeInTheDocument();
  expect(screen.getByText('1 GB')).toBeInTheDocument();
  expect(screen.getByText('2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reiniciar' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Parar' })).toBeInTheDocument();
});

it('render detail shows asleep as Dormida without container part', async () => {
  renderDetail('tienda-demo', {
    'GET /api/checks': () => ({ status: 200, body: [RENDER_CHECK] }),
    'GET /api/apps/tienda-demo/uptime': () => ({ status: 200, body: UPTIME('asleep') }),
  });
  expect(await screen.findByRole('heading', { name: 'tienda-demo' })).toBeInTheDocument();
  expect((await screen.findAllByText('Dormida')).length).toBeGreaterThan(0);
  expect(screen.queryByText('Caída')).not.toBeInTheDocument();
  expect(screen.queryByText('Imagen')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Filtrar')).not.toBeInTheDocument();
  expect(screen.getByText('https://tienda-demo.onrender.com')).toBeInTheDocument();
});

it('detail shows 30 day bars with text for each day', async () => {
  renderDetail('tienda-demo', {
    'GET /api/checks': () => ({ status: 200, body: [RENDER_CHECK] }),
    'GET /api/apps/tienda-demo/uptime': () => ({ status: 200, body: UPTIME('up') }),
  });
  const strip = await screen.findByRole('list', { name: 'Últimos 30 días' });
  const items = within(strip).getAllByRole('listitem');
  expect(items).toHaveLength(30);
  expect(items[0]).toHaveTextContent('sin datos');
  expect(items[5]).toHaveTextContent('sin fallos');
  expect(items[29]).toHaveTextContent('caída 86 min');
  expect(screen.getByText('99,5 %')).toBeInTheDocument();
});

it('leaving app detail unsubscribes logs', async () => {
  const client = fakeLiveClient();
  const off = vi.fn();
  const subscribe = client.subscribe.bind(client);
  client.subscribe = (topic, handler) => {
    const stop = subscribe(topic, handler);
    return topic === 'logs:nube'
      ? () => {
          off();
          stop();
        }
      : stop;
  };
  const view = renderDetail('nube', {}, client);
  await screen.findByLabelText('Filtrar');
  expect(off).not.toHaveBeenCalled();
  view.unmount();
  expect(off).toHaveBeenCalledTimes(1);
});

it('app detail shows open problem card', async () => {
  renderDetail('nube', {
    'GET /api/problems?app=nube&status=open': () => ({ status: 200, body: listBody([problem()]) }),
  });
  expect(await screen.findByRole('heading', { name: 'Problema abierto' })).toBeInTheDocument();
  expect(screen.getByText(/^Desde /)).toBeInTheDocument();
  expect(screen.getByText('Memoria alta en nube')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver el problema' })).toHaveAttribute(
    'href',
    `/problems/${problem().id}`,
  );
});

it('app detail hides the card without open problems', async () => {
  renderDetail('nube');
  await screen.findByLabelText('Filtrar');
  expect(screen.queryByRole('heading', { name: 'Problema abierto' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Ver el problema' })).toBeNull();
});

it('the header shows the card name, the container name and the card', async () => {
  const card = { ...DEFAULT_APP_CARD, name: 'Nube de casa', group: 'Casa' };
  renderDetail('nube', {
    'GET /api/apps': () => ({
      status: 200,
      body: { snapshot: { at: 'x', apps: [{ ...NUBE, card }] }, receivedAt: 'x' },
    }),
  });
  expect(await screen.findByRole('heading', { level: 1, name: 'Nube de casa' })).toBeVisible();
  expect(screen.getByText('nube', { selector: '.title-sub' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Ficha' })).toHaveTextContent('Casa');
});
