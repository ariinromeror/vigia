import { beforeEach, describe, it, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { callsTo, mockApi } from '../test/fetch-mock.ts';
import { renderLogin } from '../test/render-login.tsx';
import { SESSION } from '../test/session-fixture.ts';

let fetchMock: ReturnType<typeof mockApi>;

beforeEach(() => {
  fetchMock = mockApi({
    'GET /api/session': () => ({ status: 401 }),
    'GET /api/auth/methods': () => ({ status: 200, body: { passkey: false } }),
    'POST /api/auth/login': () => ({ status: 200, body: SESSION }),
  });
});

async function ready() {
  renderLogin();
  await screen.findByRole('heading', { name: 'Vigía' });
  return screen.findByLabelText('Usuario');
}

describe('LoginPage fields', () => {
  it('labels every field visibly', async () => {
    await ready();
    expect(screen.getByLabelText('Usuario')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument();
    expect(screen.getByLabelText('Código de 6 cifras')).toBeInTheDocument();
  });
  it('configures the code field for one-time codes', async () => {
    await ready();
    const code = screen.getByLabelText('Código de 6 cifras');
    expect(code).toHaveAttribute('inputmode', 'numeric');
    expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    expect(code).toHaveAttribute('maxlength', '6');
  });
  it('keeps only the first six digits typed in the code field', async () => {
    await ready();
    const code = screen.getByLabelText('Código de 6 cifras');
    await userEvent.type(code, 'ab12cd3456789');
    expect(code).toHaveValue('123456');
  });
  it('hides the password and toggles it with the show button', async () => {
    await ready();
    const password = screen.getByLabelText('Contraseña');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Ver contraseña' }));
    expect(password).toHaveAttribute('type', 'text');
    const hide = screen.getByRole('button', { name: 'Ocultar contraseña' });
    expect(hide).toHaveAttribute('aria-pressed', 'true');
  });
  it('has an enabled Entrar button before typing', async () => {
    await ready();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });
});

describe('LoginPage submit', () => {
  it('empty form: marks fields invalid, sends nothing and focuses the first', async () => {
    await ready();
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByLabelText('Usuario')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Código de 6 cifras')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Usuario')).toHaveFocus();
    expect(callsTo(fetchMock, 'POST /api/auth/login')).toHaveLength(0);
  });
  it('success: posts the credentials as typed and goes home', async () => {
    await ready();
    await userEvent.type(screen.getByLabelText('Usuario'), 'Arin');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'hunter2-long-password');
    await userEvent.type(screen.getByLabelText('Código de 6 cifras'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('HOME')).toBeInTheDocument();
    const init = callsTo(fetchMock, 'POST /api/auth/login')[0]?.[1];
    expect(JSON.parse(init?.body as string)).toEqual({
      username: 'Arin',
      password: 'hunter2-long-password',
      totp: '123456',
    });
  });
  it('shows the expired notice only when ?expired=1 is present', async () => {
    renderLogin('/login?expired=1');
    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent('Tu sesión se ha cerrado');
  });
  it('shows no expired notice without the flag', async () => {
    await ready();
    await waitFor(() => {
      expect(screen.queryByText('Tu sesión se ha cerrado')).not.toBeInTheDocument();
    });
  });
});

describe('LoginPage look', () => {
  it('the boxes show the typed digits', async () => {
    await ready();
    const code = screen.getByLabelText('Código de 6 cifras');
    await userEvent.type(code, '12ab3');
    expect(code).toHaveValue('123');
    const boxes = [...document.querySelectorAll('.faro-boxes i')].map((box) => box.textContent);
    expect(boxes).toEqual(['1', '2', '3', '', '', '']);
  });
  it('while signing in the button is busy and a second click sends nothing', async () => {
    await ready();
    const original = fetchMock.getMockImplementation();
    if (!original) throw new Error('test: fetch mock has no implementation');
    fetchMock.mockImplementation((input, init) =>
      init?.method === 'POST' ? new Promise<Response>(() => undefined) : original(input, init),
    );
    await userEvent.type(screen.getByLabelText('Usuario'), 'Arin');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'hunter2-long-password');
    await userEvent.type(screen.getByLabelText('Código de 6 cifras'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    const busy = await screen.findByRole('button', { name: 'Entrando' });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(busy);
    expect(callsTo(fetchMock, 'POST /api/auth/login')).toHaveLength(1);
  });
  it('the language button changes the language and remembers it', async () => {
    await ready();
    const other = screen.getByRole('button', { name: 'English' });
    expect(other).toHaveAttribute('lang', 'en');
    await userEvent.click(other);
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Español' })).toHaveAttribute('lang', 'es');
    expect(localStorage.getItem('vigia.lang')).toBe('en');
    expect(document.documentElement).toHaveAttribute('lang', 'en');
  });
});
