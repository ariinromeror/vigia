import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, it } from 'vitest';
import { AppDetailPage } from '../app-detail/app-detail-page.tsx';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { callsTo, mockApi, type MockRoutes } from '../test/fetch-mock.ts';

const CHECK = {
  id: '7',
  name: 'tienda-demo',
  url: 'https://tienda-demo.onrender.com',
  kind: 'render',
  appName: 'tienda-demo',
  intervalS: 3600,
  timeoutS: 30,
  enabled: true,
};

function renderDetail(routes: MockRoutes = {}) {
  const fetchMock = mockApi({
    'GET /api/apps': () => ({
      status: 200,
      body: { snapshot: { at: 'x', apps: [] }, receivedAt: 'x' },
    }),
    'GET /api/checks': () => ({ status: 200, body: [CHECK] }),
    'GET /api/apps/tienda-demo/uptime': () => ({
      status: 200,
      body: { pct24h: 100, pct7d: 100, pct30d: 100, days: [], last: null },
    }),
    ...routes,
  });
  render(
    <LiveContext value={fakeLiveClient()}>
      <MemoryRouter initialEntries={['/apps/tienda-demo']}>
        <Routes>
          <Route path="apps/:name" element={<AppDetailPage />} />
          <Route path="apps" element={<p>Lista de apps</p>} />
        </Routes>
      </MemoryRouter>
    </LiveContext>,
  );
  return fetchMock;
}

it('delete asks naming the web', async () => {
  renderDetail();
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Borrar web' }));
  const dialog = await screen.findByRole('alertdialog', { name: '¿Borrar «tienda-demo»?' });
  expect(dialog).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Borrar tienda-demo' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

it('delete removes check and goes back to apps', async () => {
  const fetchMock = renderDetail({ 'DELETE /api/checks/7': () => ({ status: 204 }) });
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Borrar web' }));
  await user.click(await screen.findByRole('button', { name: 'Borrar tienda-demo' }));
  expect(await screen.findByText('Lista de apps')).toBeInTheDocument();
  await waitFor(() => {
    expect(callsTo(fetchMock, 'DELETE /api/checks/7')).toHaveLength(1);
  });
});

it('delete failure shows a visible error', async () => {
  renderDetail({
    'DELETE /api/checks/7': () => ({ status: 404, body: { error: 'CHECK_NOT_FOUND' } }),
  });
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Borrar web' }));
  await user.click(await screen.findByRole('button', { name: 'Borrar tienda-demo' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido borrar');
});
