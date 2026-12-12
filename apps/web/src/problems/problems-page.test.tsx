import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { callsTo, mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { listBody, problem } from './problem-fixture.ts';
import { ProblemsPage } from './problems-page.tsx';

const FOTOS = problem({
  id: '22222222-2222-4222-8222-222222222222',
  title: 'raw',
  kind: 'oom-kill',
  subject: 'fotos',
  source: 'journal',
  apps: ['fotos'],
  status: 'resolved',
  count: 1,
});

function renderPage(routes: MockRoutes) {
  const fetchMock = mockApi(routes);
  const client = fakeLiveClient();
  render(
    <LiveContext value={client}>
      <MemoryRouter>
        <ProblemsPage />
      </MemoryRouter>
    </LiveContext>,
  );
  return { fetchMock, client };
}

const EMPTY = { status: 200, body: listBody([]) };

it('list shows count, last seen and source', async () => {
  renderPage({ 'GET /api/problems': () => ({ status: 200, body: listBody([problem(), FOTOS]) }) });
  const row = (await screen.findByRole('link', { name: 'Memoria alta en nube' })).closest('tr');
  expect(row).not.toBeNull();
  const cells = within(row as HTMLElement);
  expect(cells.getByText('Abierto')).toBeInTheDocument();
  expect(cells.getByText('Registros de la app')).toBeInTheDocument();
  expect(cells.getByText('2', { selector: 'td' })).toBeInTheDocument();
  expect(cells.getByText(/2 veces, la última/)).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'El sistema cerró fotos por falta de memoria' }),
  ).toHaveAttribute('href', `/problems/${FOTOS.id}`);
  expect(screen.getByText('1–2 de 2 problemas')).toBeInTheDocument();
});

it('filters become chips and clear one by one', async () => {
  const { fetchMock } = renderPage({
    'GET /api/problems': () => ({ status: 200, body: listBody([problem(), FOTOS]) }),
    'GET /api/problems?status=open': () => ({ status: 200, body: listBody([problem()]) }),
    'GET /api/problems?source=journal&status=open': () => EMPTY,
  });
  await screen.findByRole('link', { name: 'Memoria alta en nube' });
  await userEvent.selectOptions(screen.getByLabelText('Estado'), 'open');
  await userEvent.selectOptions(screen.getByLabelText('Fuente'), 'journal');
  expect(screen.getByRole('button', { name: /Estado:.*Abiertos/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Fuente:.*Sistema/ })).toBeInTheDocument();
  await waitFor(() => {
    expect(callsTo(fetchMock, 'GET /api/problems?source=journal&status=open')).toHaveLength(1);
  });
  await userEvent.click(screen.getByRole('button', { name: /Fuente:/ }));
  expect(screen.queryByRole('button', { name: /Fuente:/ })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Estado:/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Quitar todos' }));
  expect(screen.queryByRole('button', { name: /Estado:/ })).not.toBeInTheDocument();
});

it('empty state names the app and offers resolved ones', async () => {
  const { fetchMock } = renderPage({
    'GET /api/problems': () => ({ status: 200, body: listBody([FOTOS]) }),
    'GET /api/problems?app=fotos': () => EMPTY,
    'GET /api/problems?app=fotos&status=resolved': () => ({ status: 200, body: listBody([FOTOS]) }),
  });
  await screen.findByRole('link', { name: /El sistema cerró fotos/ });
  await userEvent.selectOptions(screen.getByLabelText('App'), 'fotos');
  expect(await screen.findByText('fotos no tiene problemas abiertos')).toBeInTheDocument();
  expect(screen.getByText('0 de 0 problemas')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ver los resueltos de fotos' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, 'GET /api/problems?app=fotos&status=resolved')).toHaveLength(1);
  });
  expect(screen.getByRole('button', { name: /Estado:.*Resueltos/ })).toBeInTheDocument();
});

it('filtered empty offers clear all filters', async () => {
  renderPage({
    'GET /api/problems': () => ({ status: 200, body: listBody([problem()]) }),
    'GET /api/problems?source=journal': () => EMPTY,
  });
  await screen.findByRole('link', { name: 'Memoria alta en nube' });
  await userEvent.selectOptions(screen.getByLabelText('Fuente'), 'journal');
  expect(await screen.findByText('Ningún problema coincide con los filtros')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Quitar los filtros' }));
  expect(await screen.findByRole('link', { name: 'Memoria alta en nube' })).toBeInTheDocument();
});

it('first-use empty explains what will appear', async () => {
  renderPage({ 'GET /api/problems': () => EMPTY });
  expect(await screen.findByText('Aún no hay problemas')).toBeInTheDocument();
  expect(screen.getByText(/aparecerá aquí, agrupado con los demás iguales/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver las apps' })).toHaveAttribute('href', '/apps');
  expect(screen.getByRole('columnheader', { name: 'Problema' })).toBeInTheDocument();
});

it('problems-changed reloads the list', async () => {
  let calls = 0;
  const { client } = renderPage({
    'GET /api/problems': () => {
      calls += 1;
      return { status: 200, body: listBody(calls === 1 ? [] : [problem()]) };
    },
  });
  await screen.findByText('Aún no hay problemas');
  act(() => {
    client.push('problems', { type: 'problems-changed' });
  });
  expect(await screen.findByRole('link', { name: 'Memoria alta en nube' })).toBeInTheDocument();
});

it('pagination asks the next page', async () => {
  const { fetchMock } = renderPage({
    'GET /api/problems': () => ({ status: 200, body: listBody([problem()], { total: 11 }) }),
    'GET /api/problems?page=2': () => ({
      status: 200,
      body: listBody([FOTOS], { total: 11, page: 2 }),
    }),
  });
  await screen.findByText('1–1 de 11 problemas');
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, 'GET /api/problems?page=2')).toHaveLength(1);
  });
  expect(await screen.findByText('11–11 de 11 problemas')).toBeInTheDocument();
});

it('network error offers to try again', async () => {
  let calls = 0;
  renderPage({
    'GET /api/problems': () => {
      calls += 1;
      return calls === 1 ? { status: 500 } : { status: 200, body: listBody([problem()]) };
    },
  });
  expect(await screen.findByText('No se han podido cargar los problemas')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Volver a intentarlo' }));
  expect(await screen.findByRole('link', { name: 'Memoria alta en nube' })).toBeInTheDocument();
});
