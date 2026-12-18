import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { LiveContext } from '../live/live-context.ts';
import { fakeLiveClient } from '../test/fake-live-client.ts';
import { callsTo, mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { listBody, problem } from './problem-fixture.ts';
import { ProblemsPage } from './problems-page.tsx';
import { problemsUrl } from './use-problems.ts';

const MUTED = problem({
  id: '33333333-3333-4333-8333-333333333333',
  title: 'Callado de prueba',
  scope: 'muted',
});
const EMPTY = { status: 200, body: listBody([]) };

function renderPage(routes: MockRoutes) {
  const fetchMock = mockApi(routes);
  render(
    <LiveContext value={fakeLiveClient()}>
      <MemoryRouter>
        <ProblemsPage />
      </MemoryRouter>
    </LiveContext>,
  );
  return fetchMock;
}

it('problemsUrl leaves scope out when it is real and puts it before the page otherwise', () => {
  expect(problemsUrl({ scope: 'real' })).toBe('/api/problems');
  expect(problemsUrl({ status: 'open', scope: 'muted', page: 2 })).toBe(
    '/api/problems?status=open&scope=muted&page=2',
  );
});

it('shows four options and starts on the real ones', async () => {
  renderPage({ 'GET /api/problems': () => ({ status: 200, body: listBody([problem()]) }) });
  await screen.findByRole('link', { name: 'Memoria alta en nube' });
  const group = screen.getByRole('radiogroup', { name: 'Mostrar' });
  const names = within(group)
    .getAllByRole('radio')
    .map((radio) => radio.textContent);
  expect(names).toEqual(['Reales', 'De prueba', 'Del arranque', 'Callados']);
  expect(screen.getByRole('radio', { name: 'Reales' })).toBeChecked();
  expect(screen.queryByText('callado')).not.toBeInTheDocument();
});

it('changing the group asks that scope, goes back to page 1 and tags every row', async () => {
  const fetchMock = renderPage({
    'GET /api/problems': () => ({ status: 200, body: listBody([problem()], { total: 11 }) }),
    'GET /api/problems?page=2': () => ({ status: 200, body: listBody([problem()], { total: 11, page: 2 }) }),
    'GET /api/problems?scope=muted': () => ({ status: 200, body: listBody([MUTED]) }),
  });
  await screen.findByText('1–1 de 11 problemas');
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByText('11–11 de 11 problemas');
  await userEvent.click(screen.getByRole('radio', { name: 'Callados' }));
  const row = (await screen.findByRole('link', { name: 'Callado de prueba' })).closest('tr');
  expect(within(row as HTMLElement).getByText('callado')).toBeInTheDocument();
  expect(callsTo(fetchMock, 'GET /api/problems?scope=muted')).toHaveLength(1);
});

it('an empty group says so and does not show the first-use text', async () => {
  renderPage({
    'GET /api/problems': () => ({ status: 200, body: listBody([problem()]) }),
    'GET /api/problems?scope=test': () => EMPTY,
  });
  await screen.findByRole('link', { name: 'Memoria alta en nube' });
  await userEvent.click(screen.getByRole('radio', { name: 'De prueba' }));
  expect(await screen.findByText('No hay problemas en este grupo.')).toBeInTheDocument();
  expect(screen.queryByText('Aún no hay problemas')).not.toBeInTheDocument();
});

it('clearing the filters keeps the chosen group', async () => {
  const fetchMock = renderPage({
    'GET /api/problems': () => ({ status: 200, body: listBody([problem()]) }),
    'GET /api/problems?scope=startup': () => ({ status: 200, body: listBody([problem({ scope: 'startup' })]) }),
    'GET /api/problems?status=open&scope=startup': () => EMPTY,
  });
  await screen.findByRole('link', { name: 'Memoria alta en nube' });
  await userEvent.click(screen.getByRole('radio', { name: 'Del arranque' }));
  await screen.findByText('arranque', { selector: 'td *' });
  await userEvent.selectOptions(screen.getByLabelText('Estado'), 'open');
  await userEvent.click(await screen.findByRole('button', { name: 'Quitar los filtros' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, 'GET /api/problems?scope=startup').length).toBeGreaterThanOrEqual(2);
  });
  expect(screen.getByRole('radio', { name: 'Del arranque' })).toBeChecked();
});
