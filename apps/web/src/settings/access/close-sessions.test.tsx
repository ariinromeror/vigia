import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { callsTo } from '../../test/fetch-mock.ts';
import { freezeNow, jsonBody, renderSettings } from '../settings-test-helpers.tsx';
import { MAC, section } from './access-test-helpers.tsx';

freezeNow();

const ROUTE = 'POST /api/sessions/close-others';
const withDevice = { 'GET /api/passkeys': () => ({ status: 200, body: { items: [MAC] } }) };

async function closeAll(user: ReturnType<typeof userEvent.setup>, code = '123456') {
  await user.click(await section().findByRole('button', { name: 'Cerrar todas las sesiones' }));
  await user.type(screen.getByLabelText('Código de 6 cifras'), code);
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar todas las sesiones' }),
  );
}

describe('settings access: close all sessions', () => {
  it('asks for the code and explains what will happen', async () => {
    const user = userEvent.setup();
    renderSettings();
    await user.click(await section().findByRole('button', { name: 'Cerrar todas las sesiones' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Se cerrarán en todos los aparatos menos en este.');
  });

  it('sends the code and says that no other session was open', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderSettings({ [ROUTE]: () => ({ status: 200, body: { closed: 0 } }) });
    await closeAll(user);
    expect(jsonBody(callsTo(fetchMock, ROUTE)[0]?.[1])).toEqual({ code: '123456' });
    expect(await section().findByRole('status')).toHaveTextContent('No había ninguna otra sesión abierta.');
  });

  it('says one session closed, in the singular', async () => {
    const user = userEvent.setup();
    renderSettings({ [ROUTE]: () => ({ status: 200, body: { closed: 1 } }) });
    await closeAll(user);
    expect(await section().findByRole('status')).toHaveTextContent('Se ha cerrado 1 sesión.');
  });

  it('says how many sessions closed, in the plural', async () => {
    const user = userEvent.setup();
    renderSettings({ [ROUTE]: () => ({ status: 200, body: { closed: 2 } }) });
    await closeAll(user);
    expect(await section().findByRole('status')).toHaveTextContent('Se han cerrado 2 sesiones.');
  });

  it('with devices, asks about a lost one and moves the focus to the list', async () => {
    const user = userEvent.setup();
    renderSettings({ ...withDevice, [ROUTE]: () => ({ status: 200, body: { closed: 2 } }) });
    await closeAll(user);
    expect(await section().findByText('¿Has perdido un aparato? Quítalo de esta lista.')).toBeInTheDocument();
    expect(section().getByRole('list')).toHaveFocus();
  });

  it('without devices, shows only the result', async () => {
    const user = userEvent.setup();
    renderSettings({ [ROUTE]: () => ({ status: 200, body: { closed: 2 } }) });
    await closeAll(user);
    await section().findByRole('status');
    expect(section().queryByText('¿Has perdido un aparato? Quítalo de esta lista.')).not.toBeInTheDocument();
  });

  it('a wrong code shows in the dialog and no result appears', async () => {
    const user = userEvent.setup();
    renderSettings({ [ROUTE]: () => ({ status: 401, body: { error: 'SECURITY_CODE_INVALID' } }) });
    await closeAll(user, '000000');
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('El código no es correcto');
    expect(section().queryByRole('status')).not.toBeInTheDocument();
  });
});
