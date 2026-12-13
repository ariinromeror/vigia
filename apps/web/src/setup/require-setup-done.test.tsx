import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { mockApi } from '../test/fetch-mock.ts';
import { SESSION } from '../test/session-fixture.ts';
import { renderSetup, state } from './render-setup.tsx';

const ANONYMOUS = { 'GET /api/session': () => ({ status: 401 }) };

describe('RequireSetupDone', () => {
  it('while the setup is open, /login leads to the wizard', async () => {
    mockApi({
      ...ANONYMOUS,
      ...state('open'),
      'GET /api/setup/address': () => ({ status: 401, body: { error: 'SETUP_LOCKED' } }),
    });
    renderSetup('/login');
    expect(await screen.findByRole('heading', { name: 'Configura Vigía' })).toBeInTheDocument();
  });

  it('with the setup done, /login stays the login', async () => {
    mockApi({ ...ANONYMOUS, ...state('done') });
    renderSetup('/login');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('when the setup state cannot be read, the visitor is let through', async () => {
    mockApi({
      ...ANONYMOUS,
      'GET /api/setup/state': () => ({ status: 403, body: { error: 'SETUP_NOT_PRIVATE' } }),
    });
    renderSetup('/login');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('a signed-in person in the finishing phase goes back to the last steps', async () => {
    mockApi({
      'GET /api/session': () => ({ status: 200, body: SESSION }),
      ...state('finishing'),
      'GET /api/settings/connections': () => ({ status: 200, body: [] }),
    });
    renderSetup('/');
    expect(
      await screen.findByRole('heading', { name: 'Conecta una clave de IA' }),
    ).toBeInTheDocument();
  });

  it('in the finishing phase, someone not signed in can still reach the login', async () => {
    mockApi({ ...ANONYMOUS, ...state('finishing') });
    renderSetup('/login');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });
});
