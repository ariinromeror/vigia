import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi } from '../test/fetch-mock.ts';
import { SESSION } from '../test/session-fixture.ts';
import { renderSetup, state } from './render-setup.tsx';

const SIGNED_IN = {
  'GET /api/session': () => ({ status: 200, body: SESSION }),
  ...state('finishing'),
  'GET /api/settings/connections': () => ({ status: 200, body: [] }),
};

async function toWatcher() {
  renderSetup();
  await userEvent.click(await screen.findByRole('button', { name: 'Saltar este paso' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Saltar este paso' }));
  await screen.findByRole('heading', { name: 'Vigilante externo' });
}

describe('totp step', () => {
  it('a wrong code explains itself and keeps the user on the step', async () => {
    mockApi({
      'GET /api/session': () => ({ status: 401 }),
      ...state('open'),
      'GET /api/setup/address': () => ({
        status: 200,
        body: { address: 'a.example.test', tlsMode: 'tailscale' },
      }),
      'POST /api/setup/user': () => ({ status: 200, body: { ok: true } }),
      'GET /api/setup/totp': () => ({
        status: 200,
        body: { qrSvg: '<svg></svg>', secret: 'JBSWY3DPEHPK3PXP' },
      }),
      'POST /api/setup/totp': () => ({ status: 400, body: { error: 'SETUP_TOTP_INVALID' } }),
    });
    renderSetup();
    await userEvent.click(await screen.findByRole('button', { name: 'Es correcta, seguir' }));
    await userEvent.type(await screen.findByLabelText('Usuario'), 'primera');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'una-clave-larga-123');
    await userEvent.click(screen.getByRole('button', { name: 'Seguir' }));
    expect(await screen.findByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Código que muestra la app'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar y seguir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ese código no es correcto');
    expect(
      screen.getByRole('heading', { name: 'Activa el código de 6 cifras' }),
    ).toBeInTheDocument();
  });
});

describe('watcher step', () => {
  it('an address without https is refused before asking for the code', async () => {
    mockApi(SIGNED_IN);
    await toWatcher();
    await userEvent.type(
      screen.getByLabelText('Dirección del vigilante'),
      'http://hc.example.test/x',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Guardar y seguir' }));
    expect(
      await screen.findByText('Escribe una dirección que empiece por https://'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('a good address asks for the 6-digit code', async () => {
    mockApi(SIGNED_IN);
    await toWatcher();
    await userEvent.type(
      screen.getByLabelText('Dirección del vigilante'),
      'https://hc.example.test/x',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Guardar y seguir' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});

describe('done step', () => {
  it('a not-green light is shown as it is and the panel can still be opened', async () => {
    let phase = 'finishing';
    mockApi({
      ...SIGNED_IN,
      'GET /api/setup/state': () => ({ status: 200, body: { phase } }),
      'GET /api/status/traffic-light': () => ({
        status: 200,
        body: {
          level: 'red',
          reasons: [{ code: 'gatekeeper-silent' }, { code: 'disk-high', value: 91 }],
        },
      }),
      'GET /api/host/status': () => ({ status: 503, body: { error: 'NO_DATA' } }),
      'POST /api/setup/finish': () => {
        phase = 'done';
        return { status: 200, body: { phase } };
      },
    });
    renderSetup();
    for (let i = 0; i < 3; i += 1) {
      await userEvent.click(await screen.findByRole('button', { name: 'Saltar este paso' }));
    }
    expect(await screen.findByRole('heading', { name: 'Todo listo' })).toBeInTheDocument();
    expect(await screen.findByText('Problema')).toBeInTheDocument();
    expect(screen.getByText(/91/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Entrar al panel' }));
    expect(await screen.findByText('HOME')).toBeInTheDocument();
  });
});
