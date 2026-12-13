import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi } from '../test/fetch-mock.ts';
import { SESSION } from '../test/session-fixture.ts';
import { renderSetup, state } from './render-setup.tsx';

const ANONYMOUS = { 'GET /api/session': () => ({ status: 401 }) };
const ADDRESS = {
  'GET /api/setup/address': () => ({
    status: 200,
    body: { address: 'panel.example.test', tlsMode: 'tailscale' },
  }),
};

describe('setup code screen', () => {
  it('wrong code shows the error and keeps the field', async () => {
    mockApi({
      ...ANONYMOUS,
      ...state('needs-code'),
      'POST /api/setup/unlock': () => ({ status: 401, body: { error: 'SETUP_CODE_INVALID' } }),
    });
    renderSetup();
    const field = await screen.findByLabelText('Código de instalación');
    await userEvent.type(field, 'ABCD-1234-WXYZ');
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar código' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ese código no es correcto');
    expect(field).toHaveValue('ABCD-1234-WXYZ');
  });

  it('burned code tells to run vigia setup-code', async () => {
    mockApi({
      ...ANONYMOUS,
      ...state('needs-code'),
      'POST /api/setup/unlock': () => ({ status: 423, body: { error: 'SETUP_CODE_BURNED' } }),
    });
    renderSetup();
    await userEvent.type(await screen.findByLabelText('Código de instalación'), 'AAAA');
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar código' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('vigia setup-code');
  });

  it('an empty code is explained without calling the server', async () => {
    const fetchMock = mockApi({ ...ANONYMOUS, ...state('needs-code') });
    renderSetup();
    await userEvent.click(await screen.findByRole('button', { name: 'Comprobar código' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Escribe el código de instalación');
    expect(fetchMock).toHaveBeenCalledTimes(2); // session + state only
  });
});

describe('setup steps', () => {
  it('open without a wizard session asks for the code', async () => {
    mockApi({
      ...ANONYMOUS,
      ...state('open'),
      'GET /api/setup/address': () => ({ status: 401, body: { error: 'SETUP_LOCKED' } }),
    });
    renderSetup();
    expect(await screen.findByLabelText('Código de instalación')).toBeInTheDocument();
  });

  it('back keeps what was typed', async () => {
    mockApi({ ...ANONYMOUS, ...state('open'), ...ADDRESS });
    renderSetup();
    await userEvent.click(await screen.findByRole('button', { name: 'Es correcta, seguir' }));
    const user = await screen.findByLabelText('Usuario');
    await userEvent.type(user, 'arin');
    await userEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Es correcta, seguir' }));
    expect(await screen.findByLabelText('Usuario')).toHaveValue('arin');
  });

  it('a short password only complains after leaving the field', async () => {
    mockApi({ ...ANONYMOUS, ...state('open'), ...ADDRESS });
    renderSetup();
    await userEvent.click(await screen.findByRole('button', { name: 'Es correcta, seguir' }));
    const password = await screen.findByLabelText('Contraseña');
    await userEvent.type(password, 'corta');
    expect(screen.queryByText(/al menos 12/)).not.toBeInTheDocument();
    await userEvent.tab();
    await userEvent.tab();
    expect(await screen.findByText(/al menos 12/)).toBeInTheDocument();
  });

  it('skip on AI key goes to phone', async () => {
    mockApi({
      'GET /api/session': () => ({ status: 200, body: SESSION }),
      ...state('finishing'),
      'GET /api/settings/connections': () => ({ status: 200, body: [] }),
    });
    renderSetup();
    expect(
      await screen.findByRole('heading', { name: 'Conecta una clave de IA' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Saltar este paso' }));
    expect(
      await screen.findByRole('heading', { name: 'Avisos en este móvil' }),
    ).toBeInTheDocument();
  });

  it('done phase redirects /setup to /login', async () => {
    mockApi({ ...ANONYMOUS, ...state('done') });
    renderSetup();
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('outside the private network explains it and offers a retry', async () => {
    mockApi({
      ...ANONYMOUS,
      'GET /api/setup/state': () => ({ status: 403, body: { error: 'SETUP_NOT_PRIVATE' } }),
    });
    renderSetup();
    expect(await screen.findByRole('alert')).toHaveTextContent('red privada de Tailscale');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
