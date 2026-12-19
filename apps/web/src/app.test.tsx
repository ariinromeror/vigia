import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from './app.tsx';
import { apiFetch } from './api/api-fetch.ts';
import { callsTo, mockApi } from './test/fetch-mock.ts';
import { SESSION } from './test/session-fixture.ts';

// uPlot needs matchMedia, which jsdom lacks; the chart itself is tested in charts/.
vi.mock('./charts/time-chart.tsx', () => ({ TimeChart: () => null }));

// The shell asks whether this is the installed app; jsdom has no matchMedia, a browser tab does.
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined }));
});

const OPEN_SESSION = {
  'GET /api/session': () => ({ status: 200, body: SESSION }),
  'POST /api/auth/logout': () => ({ status: 204 }),
  'GET /api/anything': () => ({ status: 401, body: { error: 'unauthenticated' } }),
};

function renderApp(entry = '/') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  it('with a session, shows Inicio, the username and a Salir button', async () => {
    mockApi(OPEN_SESSION);
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeInTheDocument();
    expect(screen.getByText('arin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salir' })).toBeInTheDocument();
  });
  it('without a session, ends on the login page with no expired notice', async () => {
    mockApi({ ...OPEN_SESSION, 'GET /api/session': () => ({ status: 401 }) });
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Vigía' })).toBeInTheDocument();
    expect(screen.queryByText('Tu sesión se ha cerrado')).not.toBeInTheDocument();
  });
  it('announces loading while the session is being checked', () => {
    mockApi(OPEN_SESSION);
    renderApp();
    expect(screen.getByRole('status')).toHaveTextContent('Comprobando tu sesión');
  });
  it('an expired session during use returns to login once, with the notice', async () => {
    const fetchMock = mockApi(OPEN_SESSION);
    renderApp();
    await screen.findByRole('heading', { name: 'Inicio' });
    await act(async () => {
      await apiFetch('/api/anything').catch(() => undefined);
    });
    expect(await screen.findByRole('heading', { name: 'Vigía' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Tu sesión se ha cerrado');
    expect(callsTo(fetchMock, 'GET /api/session')).toHaveLength(1);
  });
  it('Salir posts the logout with the CSRF token and shows login', async () => {
    const fetchMock = mockApi(OPEN_SESSION);
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name: 'Salir' }));
    expect(await screen.findByRole('heading', { name: 'Vigía' })).toBeInTheDocument();
    const init = callsTo(fetchMock, 'POST /api/auth/logout')[0]?.[1];
    expect(new Headers(init?.headers).get('x-csrf-token')).toBe('csrf-test-token');
    expect(screen.queryByText('Tu sesión se ha cerrado')).not.toBeInTheDocument();
  });
});

describe('App side menu', () => {
  it('opens with the menu button and closes with Escape, returning focus', async () => {
    mockApi(OPEN_SESSION);
    renderApp();
    const button = await screen.findByRole('button', { name: 'Abrir menú' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const nav = screen.getByRole('navigation', { name: 'Menú principal' });
    expect(nav).toContainElement(document.activeElement as HTMLElement);
    await userEvent.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
  it('Apps menu item is a link to /apps', async () => {
    mockApi(OPEN_SESSION);
    renderApp();
    const nav = await screen.findByRole('navigation', { name: 'Menú principal' });
    expect(within(nav).getByRole('link', { name: 'Apps' })).toHaveAttribute('href', '/apps');
  });
  it('Problemas menu item is a link to /problems', async () => {
    mockApi(OPEN_SESSION);
    renderApp();
    const nav = await screen.findByRole('navigation', { name: 'Menú principal' });
    expect(within(nav).getByRole('link', { name: 'Problemas' })).toHaveAttribute(
      'href',
      '/problems',
    );
  });
  it('Línea de tiempo menu item is a link to /timeline', async () => {
    mockApi(OPEN_SESSION);
    renderApp();
    const nav = await screen.findByRole('navigation', { name: 'Menú principal' });
    expect(within(nav).getByRole('link', { name: 'Línea de tiempo' })).toHaveAttribute(
      'href',
      '/timeline',
    );
  });
  it('Alertas y reglas menu item is a link to /alerts', async () => {
    mockApi(OPEN_SESSION);
    renderApp();
    const nav = await screen.findByRole('navigation', { name: 'Menú principal' });
    expect(within(nav).getByRole('link', { name: 'Alertas y reglas' })).toHaveAttribute(
      'href',
      '/alerts',
    );
  });
  it('Ajustes menu item is a link to /settings', async () => {
    mockApi(OPEN_SESSION);
    renderApp();
    const nav = await screen.findByRole('navigation', { name: 'Menú principal' });
    expect(within(nav).getByRole('link', { name: 'Ajustes' })).toHaveAttribute('href', '/settings');
  });
  it('lists Inicio as the current page and Copias as a link', async () => {
    mockApi(OPEN_SESSION);
    renderApp();
    const nav = await screen.findByRole('navigation', { name: 'Menú principal' });
    const home = within(nav).getByRole('link', { name: 'Inicio' });
    expect(home).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Copias' })).toHaveAttribute('href', '/backups');
    expect(nav.querySelector('[aria-disabled="true"]')).toBeNull();
  });
});
