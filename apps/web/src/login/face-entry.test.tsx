import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  getPasskeyClient,
  setPasskeyClient,
  type PasskeyClient,
} from '../passkeys/passkey-client.ts';
import { callsTo, mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { renderLogin } from '../test/render-login.tsx';
import { SESSION } from '../test/session-fixture.ts';

const saved = getPasskeyClient();
const OPTIONS = { challenge: 'abc' };
const ANSWER = { id: 'key-1', type: 'public-key' };

function device(overrides: Partial<PasskeyClient> = {}): PasskeyClient {
  return {
    supported: () => true,
    create: () => Promise.reject(new Error('test: create is not used here')),
    get: vi.fn(() => Promise.resolve(ANSWER)),
    ...overrides,
  };
}

function serve(passkey: boolean | 'broken', extra: MockRoutes = {}) {
  return mockApi({
    'GET /api/session': () => ({ status: 401 }),
    'GET /api/auth/methods': () =>
      passkey === 'broken' ? { status: 500 } : { status: 200, body: { passkey } },
    'POST /api/auth/passkey/options': () => ({ status: 200, body: OPTIONS }),
    'POST /api/auth/passkey/verify': () => ({ status: 200, body: SESSION }),
    ...extra,
  });
}

const faceButton = () => document.querySelector<HTMLElement>('[data-face]');

beforeEach(() => {
  setPasskeyClient(device());
});
afterEach(() => {
  setPasskeyClient(saved);
});

describe('face entry', () => {
  it('without devices the password form shows at once', async () => {
    serve(false);
    renderLogin();
    expect(await screen.findByLabelText('Usuario')).toBeInTheDocument();
    expect(faceButton()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Usar Face ID o huella' })).not.toBeInTheDocument();
  });

  it('with devices the face button shows first', async () => {
    serve(true);
    renderLogin();
    await waitFor(() => {
      expect(faceButton()).not.toBeNull();
    });
    expect(screen.queryByLabelText('Usuario')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Usar contraseña y código' })).toBeInTheDocument();
  });

  it('the two links swap the forms and move the focus', async () => {
    serve(true);
    renderLogin();
    await userEvent.click(await screen.findByRole('button', { name: 'Usar contraseña y código' }));
    expect(screen.getByLabelText('Usuario')).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Usar Face ID o huella' }));
    expect(faceButton()).toHaveFocus();
  });

  it('if the methods cannot be read, the password form shows', async () => {
    serve('broken');
    renderLogin();
    expect(await screen.findByLabelText('Usuario')).toBeInTheDocument();
    expect(faceButton()).toBeNull();
  });

  it('if the methods never answer, the password form shows after a few seconds', async () => {
    const answer = serve(true);
    answer.mockImplementation((input: unknown) =>
      Promise.resolve(
        String(input) === '/api/auth/methods' ? new Promise<Response>(() => {}) : new Response(null, { status: 401 }),
      ),
    );
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderLogin();
      await vi.advanceTimersByTimeAsync(4100);
      expect(await screen.findByLabelText('Usuario')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('a browser without passkeys gets the password form', async () => {
    serve(true);
    setPasskeyClient(device({ supported: () => false }));
    renderLogin();
    expect(await screen.findByLabelText('Usuario')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usar Face ID o huella' })).not.toBeInTheDocument();
  });

  it('a good face goes home and sends the device answer', async () => {
    const fetchMock = serve(true);
    renderLogin();
    await userEvent.click(await screen.findByRole('button', { name: /Entrar/ }));
    expect(await screen.findByText('HOME')).toBeInTheDocument();
    const init = callsTo(fetchMock, 'POST /api/auth/passkey/verify')[0]?.[1];
    expect(JSON.parse(init?.body as string)).toEqual({ response: ANSWER });
  });

  it('a cancelled face offers password and code', async () => {
    serve(true);
    const cancelled = new Error('user cancelled');
    cancelled.name = 'NotAllowedError';
    setPasskeyClient(device({ get: () => Promise.reject(cancelled) }));
    renderLogin();
    await userEvent.click(await screen.findByRole('button', { name: /Entrar/ }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se ha podido comprobar tu cara o huella');
    expect(alert).toHaveTextContent('entra con contraseña y código');
    expect(screen.getByRole('button', { name: 'Usar contraseña y código' })).toBeInTheDocument();
  });

  it('a removed device is told so and gets the password form', async () => {
    serve(true, {
      'POST /api/auth/passkey/verify': () => ({ status: 401, body: { error: 'PASSKEY_UNKNOWN' } }),
    });
    renderLogin();
    await userEvent.click(await screen.findByRole('button', { name: /Entrar/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este aparato ya no está en la lista',
    );
    expect(screen.getByLabelText('Usuario')).toBeInTheDocument();
  });

  it('a double tap sends one request', async () => {
    const fetchMock = serve(true);
    setPasskeyClient(device({ get: () => new Promise(() => undefined) }));
    renderLogin();
    const button = await screen.findByRole('button', { name: /Entrar/ });
    await userEvent.dblClick(button);
    expect(callsTo(fetchMock, 'POST /api/auth/passkey/options')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Entrando/ })).toHaveAttribute('aria-busy', 'true');
  });
});
