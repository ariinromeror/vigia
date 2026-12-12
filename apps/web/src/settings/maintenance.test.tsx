import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { freezeNow, jsonBody, renderSettings, windowBody } from './settings-test-helpers.tsx';

freezeNow();

const running = (minutes: number, scope = 'all') => ({
  'GET /api/maintenance': () => ({ status: 200, body: [windowBody(minutes, scope)] }),
});

it('maintenance shows end time before starting', async () => {
  renderSettings();
  expect(
    await screen.findByText('Si empieza ahora, se acaba solo a las 11:45.'),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('radio', { name: '2 h' }));
  expect(screen.getByText('Si empieza ahora, se acaba solo a las 12:45.')).toBeInTheDocument();
});

it('start sends the chosen app and time', async () => {
  const { fetchMock } = renderSettings({
    'POST /api/maintenance': () => ({ status: 201, body: windowBody(240, 'nube') }),
  });
  await userEvent.selectOptions(await screen.findByLabelText('Qué silenciar'), 'nube');
  await userEvent.click(screen.getByRole('radio', { name: '4 h' }));
  await userEvent.click(screen.getByRole('button', { name: 'Empezar el mantenimiento' }));
  expect(jsonBody(callsTo(fetchMock, 'POST /api/maintenance')[0]?.[1])).toEqual({
    scope: 'nube',
    minutes: 240,
  });
  expect(await screen.findByText('En mantenimiento hasta las 14:45: nube')).toBeInTheDocument();
});

it('server error keeps the chosen values and says what to do', async () => {
  renderSettings({ 'POST /api/maintenance': () => ({ status: 500 }) });
  const select = await screen.findByLabelText('Qué silenciar');
  await userEvent.selectOptions(select, 'fotos');
  await userEvent.click(screen.getByRole('radio', { name: '2 h' }));
  await userEvent.click(screen.getByRole('button', { name: 'Empezar el mantenimiento' }));
  expect(await screen.findByText(/No se ha podido empezar el mantenimiento/)).toBeInTheDocument();
  expect(select).toHaveValue('fotos');
  expect(screen.getByRole('radio', { name: '2 h' })).toHaveAttribute('aria-checked', 'true');
  expect(screen.getByRole('button', { name: 'Empezar el mantenimiento' })).toBeEnabled();
});

it('running maintenance offers end and extend', async () => {
  const { fetchMock } = renderSettings({
    ...running(60),
    'PATCH /api/maintenance/w1': (init) => ({
      status: 200,
      body: {
        ...windowBody((jsonBody(init) as { action: string }).action === 'extend' ? 90 : 60),
        endedAt: null,
      },
    }),
  });
  expect(
    await screen.findByText('En mantenimiento hasta las 11:45: todo el servidor'),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Alargar 30 min' }));
  expect(
    await screen.findByText('En mantenimiento hasta las 12:15: todo el servidor'),
  ).toBeInTheDocument();
  expect(jsonBody(callsTo(fetchMock, 'PATCH /api/maintenance/w1')[0]?.[1])).toEqual({
    action: 'extend',
  });
  expect(screen.getByRole('button', { name: 'Terminar ahora' })).toBeInTheDocument();
});

it('ending a maintenance removes it', async () => {
  renderSettings({
    ...running(60),
    'PATCH /api/maintenance/w1': () => ({
      status: 200,
      body: { ...windowBody(60), endedAt: new Date().toISOString() },
    }),
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Terminar ahora' }));
  expect(
    await screen.findByRole('button', { name: 'Empezar el mantenimiento' }),
  ).toBeInTheDocument();
  expect(screen.queryByText(/En mantenimiento hasta/)).not.toBeInTheDocument();
});

it('security sentence is visible', async () => {
  renderSettings(running(60));
  expect(await screen.findByText('Los avisos de seguridad sí llegan.')).toBeVisible();
});
