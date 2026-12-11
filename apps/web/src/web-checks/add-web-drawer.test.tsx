import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { LiveContext } from '../live/live-context.ts';
import { AppsPage } from '../apps/apps-page.tsx';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { callsTo, mockApi, type MockRoutes } from '../test/fetch-mock.ts';

function renderApps(routes: MockRoutes = {}) {
  const fetchMock = mockApi({
    'GET /api/apps': () => ({
      status: 200,
      body: { snapshot: { at: 'x', apps: [] }, receivedAt: 'x' },
    }),
    'GET /api/checks': () => ({ status: 200, body: [] }),
    ...routes,
  });
  render(
    <LiveContext value={fakeLiveClient()}>
      <MemoryRouter>
        <AppsPage />
      </MemoryRouter>
    </LiveContext>,
  );
  return fetchMock;
}

async function openForm() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Añadir web' }));
  return { user, dialog: await screen.findByRole('dialog', { name: 'Añadir web' }) };
}

const interval = () => screen.getByLabelText<HTMLSelectElement>('Cada cuánto');

it('form rejects render interval under 10 min with visible message', async () => {
  const fetchMock = renderApps();
  const { user } = await openForm();
  await user.type(screen.getByLabelText('Nombre'), 'tienda');
  await user.type(screen.getByLabelText('Dirección'), 'https://tienda.onrender.com');
  await user.click(screen.getByRole('radio', { name: 'Render' }));
  await user.selectOptions(interval(), '2 minutos');
  await user.tab();
  const message =
    'Para webs de Render el mínimo es cada 10 minutos, para no despertarla sin parar.';
  expect(await screen.findByText(message)).toBeVisible();
  expect(interval()).toHaveAttribute('aria-invalid', 'true');
  await user.click(screen.getByRole('button', { name: 'Guardar web' }));
  expect(callsTo(fetchMock, 'POST /api/checks')).toHaveLength(0);
});

it('form sends render check with slug as appName', async () => {
  let sent: unknown;
  let listed = 0;
  renderApps({
    'GET /api/checks': () => {
      listed += 1;
      return { status: 200, body: [] };
    },
    'POST /api/checks': (init) => {
      sent = JSON.parse(init?.body as string);
      return { status: 201, body: { id: '9' } };
    },
  });
  const { user } = await openForm();
  await user.type(screen.getByLabelText('Nombre'), 'Tienda Demo');
  await user.type(screen.getByLabelText('Dirección'), 'https://tienda.onrender.com');
  await user.click(screen.getByRole('radio', { name: 'Render' }));
  await user.click(screen.getByRole('button', { name: 'Guardar web' }));
  await waitFor(() => {
    expect(sent).toEqual({
      name: 'Tienda Demo',
      url: 'https://tienda.onrender.com',
      kind: 'render',
      appName: 'tienda-demo',
      intervalS: 3600,
    });
  });
  expect(await screen.findByText('Web añadida')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(listed).toBe(2);
});

it('form keeps default interval following the kind until touched', async () => {
  renderApps();
  const { user } = await openForm();
  expect(interval().value).toBe('60');
  await user.click(screen.getByRole('radio', { name: 'Render' }));
  expect(interval().value).toBe('3600');
  await user.selectOptions(interval(), '2 horas');
  await user.click(screen.getByRole('radio', { name: 'Contenedor' }));
  expect(interval().value).toBe('7200');
});

it('form closes with Escape and returns focus', async () => {
  renderApps();
  const { user, dialog } = await openForm();
  expect(screen.getByLabelText('Nombre')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(dialog).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Añadir web' })).toHaveFocus();
});

it('form shows a visible error when the server rejects the web', async () => {
  renderApps({ 'POST /api/checks': () => ({ status: 400, body: { error: 'CHECK_INVALID' } }) });
  const { user } = await openForm();
  await user.type(screen.getByLabelText('Nombre'), 'blog');
  await user.type(screen.getByLabelText('Dirección'), 'https://blog.example.com');
  await user.click(screen.getByRole('button', { name: 'Guardar web' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar');
  expect(screen.getByRole('button', { name: 'Guardar web' })).toBeEnabled();
});
