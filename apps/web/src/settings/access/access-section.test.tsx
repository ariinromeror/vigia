import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  getPasskeyClient,
  setPasskeyClient,
  type PasskeyClient,
} from '../../passkeys/passkey-client.ts';
import { deviceLabel } from '../../pwa/device.ts';
import { callsTo } from '../../test/fetch-mock.ts';
import { freezeNow, jsonBody, renderSettings } from '../settings-test-helpers.tsx';
import { MAC, PHONE, section } from './access-test-helpers.tsx';

freezeNow();
const saved = getPasskeyClient();
const OPTIONS = { challenge: 'abc' };
const ANSWER = { id: 'key-1', type: 'public-key' };

function device(overrides: Partial<PasskeyClient> = {}): PasskeyClient {
  return {
    supported: () => true,
    create: vi.fn(() => Promise.resolve(ANSWER)),
    get: () => Promise.reject(new Error('test: get is not used here')),
    ...overrides,
  };
}

const optionsRoute = () => ({ status: 200, body: OPTIONS });
const createdRoute = () => ({ status: 201, body: { ...MAC, label: deviceLabel() } });

async function typeCodeAndContinue(user: ReturnType<typeof userEvent.setup>, code = '123456') {
  await user.click(section().getByRole('button', { name: 'Añadir este aparato' }));
  await user.type(screen.getByLabelText('Código de 6 cifras'), code);
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Añadir este aparato' }),
  );
}

beforeEach(() => {
  setPasskeyClient(device());
});
afterEach(() => {
  setPasskeyClient(saved);
});

describe('settings access', () => {
  it('an empty list says no device yet', async () => {
    renderSettings();
    expect(await section().findByText('Ningún aparato añadido todavía.')).toBeInTheDocument();
  });

  it('each device shows its name, day, last sign-in and which one is in use', async () => {
    renderSettings({ 'GET /api/passkeys': () => ({ status: 200, body: { items: [MAC, PHONE] } }) });
    const list = await section().findByRole('list');
    expect(list).toHaveTextContent('Mac · Añadido el 20 nov · Última entrada hace 3 horas');
    expect(list).toHaveTextContent(
      'iPhone · Añadido el 20 nov · Sin entradas todavía · Es el que estás usando',
    );
  });

  it('adding sends the code, then the name and the device answer', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderSettings({
      'POST /api/passkeys/options': optionsRoute,
      'POST /api/passkeys': createdRoute,
    });
    await section().findByText('Ningún aparato añadido todavía.');
    await typeCodeAndContinue(user);
    expect(jsonBody(callsTo(fetchMock, 'POST /api/passkeys/options')[0]?.[1])).toEqual({
      code: '123456',
    });
    await user.click(await screen.findByRole('button', { name: 'Usar cara o huella' }));
    expect(getPasskeyClient().create).toHaveBeenCalledWith(OPTIONS);
    await vi.waitFor(() => {
      expect(callsTo(fetchMock, 'POST /api/passkeys')).toHaveLength(1);
    });
    expect(jsonBody(callsTo(fetchMock, 'POST /api/passkeys')[0]?.[1])).toEqual({
      label: deviceLabel(),
      response: ANSWER,
    });
    expect(callsTo(fetchMock, 'GET /api/passkeys').length).toBeGreaterThan(1);
  });

  it('a wrong code shows in the dialog and nothing else is asked', async () => {
    const user = userEvent.setup();
    renderSettings({
      'POST /api/passkeys/options': () => ({
        status: 401,
        body: { error: 'SECURITY_CODE_INVALID' },
      }),
    });
    await section().findByText('Ningún aparato añadido todavía.');
    await typeCodeAndContinue(user);
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
      'El código no es correcto',
    );
    expect(screen.queryByRole('button', { name: 'Usar cara o huella' })).not.toBeInTheDocument();
  });

  it('a cancelled face is tried again without asking for another code', async () => {
    const user = userEvent.setup();
    const cancelled = new Error('cancelled');
    cancelled.name = 'NotAllowedError';
    const create = vi.fn().mockRejectedValueOnce(cancelled).mockResolvedValueOnce(ANSWER);
    setPasskeyClient(device({ create }));
    const { fetchMock } = renderSettings({
      'POST /api/passkeys/options': optionsRoute,
      'POST /api/passkeys': createdRoute,
    });
    await section().findByText('Ningún aparato añadido todavía.');
    await typeCodeAndContinue(user);
    await user.click(await screen.findByRole('button', { name: 'Usar cara o huella' }));
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
      'No se ha podido comprobar tu cara o huella',
    );
    await user.click(screen.getByRole('button', { name: 'Usar cara o huella' }));
    await vi.waitFor(() => {
      expect(callsTo(fetchMock, 'POST /api/passkeys')).toHaveLength(1);
    });
    expect(callsTo(fetchMock, 'POST /api/passkeys/options')).toHaveLength(1);
  });

  it('closing half way saves nothing', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderSettings({ 'POST /api/passkeys/options': optionsRoute });
    await section().findByText('Ningún aparato añadido todavía.');
    await typeCodeAndContinue(user);
    await screen.findByRole('button', { name: 'Usar cara o huella' });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST /api/passkeys')).toHaveLength(0);
  });

  it('a device already on the list is told so', async () => {
    const user = userEvent.setup();
    renderSettings({
      'POST /api/passkeys/options': optionsRoute,
      'POST /api/passkeys': () => ({ status: 409, body: { error: 'PASSKEY_EXISTS' } }),
    });
    await section().findByText('Ningún aparato añadido todavía.');
    await typeCodeAndContinue(user);
    await user.click(await screen.findByRole('button', { name: 'Usar cara o huella' }));
    expect(await section().findByRole('alert')).toHaveTextContent(
      'Este aparato ya está en la lista.',
    );
  });

  it('a browser without passkeys shows no add button', async () => {
    setPasskeyClient(device({ supported: () => false }));
    renderSettings();
    expect(
      await section().findByText('Este navegador no permite entrar con cara o huella.'),
    ).toBeInTheDocument();
    expect(
      section().queryByRole('button', { name: 'Añadir este aparato' }),
    ).not.toBeInTheDocument();
  });
});
