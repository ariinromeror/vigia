import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, type MockReply } from '../test/fetch-mock.ts';
import { renderLogin } from '../test/render-login.tsx';
import { SESSION } from '../test/session-fixture.ts';

const PASSWORD = 'hunter2-long-password';

async function fillAndSubmit() {
  await screen.findByLabelText('Usuario');
  await userEvent.type(screen.getByLabelText('Usuario'), 'arin');
  await userEvent.type(screen.getByLabelText('Contraseña'), PASSWORD);
  await userEvent.type(screen.getByLabelText('Código de 6 cifras'), '123456');
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

async function loginFailsWith(reply: MockReply) {
  mockApi({
    'GET /api/session': () => ({ status: 401 }),
    'POST /api/auth/login': () => reply,
  });
  renderLogin();
  await fillAndSubmit();
  return screen.findByRole('alert');
}

describe('LoginPage errors', () => {
  it('401: generic alert, keeps the username, clears and focuses the code', async () => {
    const alert = await loginFailsWith({ status: 401, body: { error: 'invalid_credentials' } });
    expect(alert).toHaveTextContent('No se ha podido entrar');
    expect(alert).not.toHaveTextContent(PASSWORD);
    expect(screen.getByLabelText('Usuario')).toHaveValue('arin');
    expect(screen.getByLabelText('Código de 6 cifras')).toHaveValue('');
    expect(screen.getByLabelText('Código de 6 cifras')).toHaveFocus();
  });
  it('429 locked: tells how many minutes to wait', async () => {
    const alert = await loginFailsWith({
      status: 429,
      body: { error: 'locked', retryAfterSeconds: 600 },
    });
    expect(alert).toHaveTextContent('10 minutos');
  });
  it('429 locked: uses the singular for one minute', async () => {
    const alert = await loginFailsWith({
      status: 429,
      body: { error: 'locked', retryAfterSeconds: 60 },
    });
    expect(alert).toHaveTextContent(/\b1 minuto\b(?!s)/);
  });
  it('429 rate_limited: shows the rate-limit text', async () => {
    const alert = await loginFailsWith({
      status: 429,
      body: { error: 'rate_limited', retryAfterSeconds: 30 },
    });
    expect(alert).toHaveTextContent(/demasiados intentos/i);
    expect(alert).not.toHaveTextContent(PASSWORD);
  });
  it('500: shows a generic error alert without the password', async () => {
    const alert = await loginFailsWith({ status: 500, body: { error: 'internal' } });
    expect(alert).toBeInTheDocument();
    expect(alert).not.toHaveTextContent(PASSWORD);
  });
});

describe('LoginPage pending request', () => {
  it('marks the button busy, still enabled, while waiting', async () => {
    const fetchMock = mockApi({
      'GET /api/session': () => ({ status: 401 }),
      'POST /api/auth/login': () => ({ status: 200, body: SESSION }),
    });
    const original = fetchMock.getMockImplementation();
    if (!original) throw new Error('test: fetch mock has no implementation');
    let release = () => {};
    fetchMock.mockImplementation((path, init) =>
      path === '/api/auth/login'
        ? new Promise<Response>((resolve) => {
            release = () => {
              resolve(new Response(JSON.stringify(SESSION), { status: 200 }));
            };
          })
        : original(path, init),
    );
    renderLogin();
    await fillAndSubmit();
    const button = await screen.findByRole('button', { name: /entr/i });
    expect(button).toBeEnabled();
    expect(button).toHaveTextContent('Entrando');
    expect(button).toHaveAttribute('aria-busy', 'true');
    release();
    expect(await screen.findByText('HOME')).toBeInTheDocument();
  });
});
