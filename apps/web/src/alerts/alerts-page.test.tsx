import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { jsonBody } from '../settings/settings-test-helpers.tsx';
import { DEFAULT_RULES, renderAlerts } from './alerts-test-helpers.tsx';

const SAVE = 'Guardar cambios';

async function rule(name: string) {
  return within(await screen.findByRole('group', { name }));
}

async function memoryLimit() {
  return (await rule('Memoria alta')).getByRole('textbox', { name: 'Límite' });
}

it('switch saves at once and keeps numbers', async () => {
  const { fetchMock } = renderAlerts({
    'PUT /api/alerts/rules': () => ({ status: 200, body: DEFAULT_RULES }),
  });
  const limit = await memoryLimit();
  await userEvent.clear(limit);
  await userEvent.type(limit, '95');
  const toggle = (await rule('Memoria alta')).getByRole('switch', { name: 'Memoria alta' });
  await userEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  const sent = callsTo(fetchMock, 'PUT /api/alerts/rules')[0]?.[1];
  expect(jsonBody(sent)).toEqual({ rules: [{ id: 'memory-high', enabled: false, params: {} }] });
  await userEvent.click(toggle);
  expect(await memoryLimit()).toHaveValue('95');
});

it('switch goes back and says why when saving fails', async () => {
  renderAlerts({ 'PUT /api/alerts/rules': () => ({ status: 500 }) });
  const toggle = (await rule('Memoria alta')).getByRole('switch', { name: 'Memoria alta' });
  await userEvent.click(toggle);
  expect(await screen.findByText(/No se ha podido guardar/)).toBeInTheDocument();
  expect(toggle).toHaveAttribute('aria-checked', 'true');
});

it('off rule hides its numbers', async () => {
  renderAlerts({ 'PUT /api/alerts/rules': () => ({ status: 200, body: DEFAULT_RULES }) });
  const action = await rule('Acción hecha');
  expect(action.getAllByRole('textbox').length).toBeGreaterThan(0);
  await userEvent.click(action.getByRole('switch', { name: 'Acción hecha' }));
  expect(action.queryByRole('textbox')).not.toBeInTheDocument();
  expect((await rule('Memoria alta')).getAllByRole('textbox').length).toBeGreaterThan(0);
});

it('save is disabled until a number changes', async () => {
  renderAlerts();
  const server = within(await screen.findByRole('region', { name: 'Servidor' }));
  expect(server.getByRole('button', { name: SAVE })).toBeDisabled();
  expect(server.getByText('Se activa al cambiar un número.')).toBeInTheDocument();
  await userEvent.type(await memoryLimit(), '1');
  expect(server.getByRole('button', { name: SAVE })).toBeEnabled();
});

it('pristine field shows no error while typing', async () => {
  renderAlerts();
  const limit = await memoryLimit();
  await userEvent.clear(limit);
  await userEvent.type(limit, '999');
  expect(limit).not.toHaveAttribute('aria-invalid', 'true');
  expect(screen.queryByText('Entre 1 y 100')).not.toBeInTheDocument();
});

it('out of range shows the limit on blur', async () => {
  renderAlerts();
  const limit = await memoryLimit();
  await userEvent.clear(limit);
  await userEvent.type(limit, '150');
  await userEvent.tab();
  expect(limit).toHaveAttribute('aria-invalid', 'true');
  const message = screen.getByText('Entre 1 y 100');
  expect(limit.getAttribute('aria-describedby')).toBe(message.id);
});

it('error clears on first keystroke', async () => {
  renderAlerts();
  const limit = await memoryLimit();
  await userEvent.clear(limit);
  await userEvent.type(limit, '150');
  await userEvent.tab();
  await userEvent.type(limit, '0');
  expect(limit).not.toHaveAttribute('aria-invalid', 'true');
  expect(screen.queryByText('Entre 1 y 100')).not.toBeInTheDocument();
});

it('api error is shown next to the field', async () => {
  renderAlerts({
    'PUT /api/alerts/rules': () => ({
      status: 400,
      body: { error: 'ALERT_RULE_INVALID', rule: 'memory-high', field: 'limitPct' },
    }),
  });
  const limit = await memoryLimit();
  await userEvent.clear(limit);
  await userEvent.type(limit, '95');
  const server = within(await screen.findByRole('region', { name: 'Servidor' }));
  await userEvent.click(server.getByRole('button', { name: SAVE }));
  expect(await (await rule('Memoria alta')).findByText('Entre 1 y 100')).toBeInTheDocument();
  expect(limit).toHaveValue('95');
});

it('system section lists expiry and trends', async () => {
  renderAlerts();
  const system = within(await screen.findByRole('region', { name: 'Sistema' }));
  for (const name of [
    'Vigía deja de recibir datos',
    'Vigía gasta de más',
    'Caducidades',
    'Actualizaciones',
    'Tendencias',
  ]) {
    expect(system.getByRole('group', { name })).toBeInTheDocument();
  }
});
