import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { freezeNow, jsonBody, NOTIFY_ON, PHONE, renderSettings } from './settings-test-helpers.tsx';

const push = vi.hoisted(() => ({ status: 'on', refresh: vi.fn() }));
vi.mock('../pwa/use-push.ts', () => ({ usePush: () => push }));
const subscribe = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('../pwa/subscribe.ts', () => ({ subscribeToPush: subscribe }));

freezeNow();

const NO_PHONES = { 'GET /api/push/subscriptions': () => ({ status: 200, body: { items: [] } }) };

it('test button disabled without phones', async () => {
  renderSettings(NO_PHONES);
  const button = await screen.findByRole('button', { name: 'Enviar notificación de prueba' });
  await screen.findByText('Ningún móvil activado todavía.');
  await waitFor(() => {
    expect(button).toBeDisabled();
  });
});

it('test button is enabled with a phone and says sent', async () => {
  renderSettings({ 'POST /api/push/test': () => ({ status: 202, body: { queued: true } }) });
  const button = await screen.findByRole('button', { name: 'Enviar notificación de prueba' });
  await screen.findByText('iPhone');
  expect(button).toBeEnabled();
  await userEvent.click(button);
  expect(await screen.findByText(/Enviada…/)).toBeInTheDocument();
});

it('switch saves at once', async () => {
  const { fetchMock } = renderSettings({
    'PUT /api/settings/notify': () => ({ status: 200, body: { enabled: false } }),
  });
  const toggle = await screen.findByRole('switch', { name: 'Avisos al móvil' });
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  await userEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  expect(jsonBody(callsTo(fetchMock, 'PUT /api/settings/notify')[0]?.[1])).toEqual({
    enabled: false,
  });
});

it('switch goes back and says why when the server fails', async () => {
  renderSettings({ 'PUT /api/settings/notify': () => ({ status: 500 }) });
  const toggle = await screen.findByRole('switch', { name: 'Avisos al móvil' });
  await userEvent.click(toggle);
  expect(await screen.findByText(/No se ha podido guardar/)).toBeInTheDocument();
  expect(toggle).toHaveAttribute('aria-checked', 'true');
});

it('lists the phone with its dates', async () => {
  renderSettings();
  expect(await screen.findByText('iPhone')).toBeInTheDocument();
  expect(screen.getByText(/Activado el 29 nov/)).toBeInTheDocument();
  expect(screen.getByText(/Sin envíos todavía/)).toBeInTheDocument();
});

it('offers to activate this phone when it is not on the list', async () => {
  push.status = 'off';
  renderSettings({
    'GET /api/push/subscriptions': () => ({ status: 200, body: { items: [PHONE] } }),
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Activar en este móvil' }));
  expect(subscribe).toHaveBeenCalledOnce();
  push.status = 'on';
});

it('needs-install explains how to add Vigía to the home screen', async () => {
  push.status = 'needs-install';
  renderSettings(NO_PHONES);
  expect(await screen.findByText(/añade Vigía a la pantalla de inicio/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Activar en este móvil' })).not.toBeInTheDocument();
  push.status = 'on';
});

it('denied explains how to allow notifications', async () => {
  push.status = 'denied';
  renderSettings(NO_PHONES);
  expect(await screen.findByText(/permitir los avisos/)).toBeInTheDocument();
  push.status = 'on';
});

it('watchdog shows time since the last signal', async () => {
  renderSettings({
    'GET /api/settings/notify': () => ({
      status: 200,
      body: {
        enabled: true,
        heartbeat: { lastOkAt: new Date(Date.now() - 20_000).toISOString(), lastError: null },
      },
    }),
  });
  expect(await screen.findByText('Última señal hace 20 segundos')).toBeInTheDocument();
});

it('watchdog says not configured', async () => {
  renderSettings({ 'GET /api/settings/notify': () => NOTIFY_ON });
  expect(await screen.findByText('Sin configurar')).toBeInTheDocument();
});

it('watchdog error is shown in plain words, never raw', async () => {
  renderSettings({
    'GET /api/settings/notify': () => ({
      status: 200,
      body: { enabled: true, heartbeat: { lastOkAt: null, lastError: 'ECONNREFUSED 10.0.0.1' } },
    }),
  });
  expect(
    await screen.findByText(/No se ha podido avisar al vigilante externo/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/ECONNREFUSED/)).not.toBeInTheDocument();
});
