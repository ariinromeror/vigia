import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { auditBody, auditEntry } from './audit-fixture.ts';
import { freezeNow, key, renderPage } from './audit-test-helpers.tsx';

freezeNow();

const reply = () => ({ status: 200, body: auditBody([auditEntry()]) });

it('a chip removes its own filter', async () => {
  const { fetchMock } = renderPage({
    [key('7d')]: reply,
    [key('30d', '&kind=action')]: reply,
    [key('30d')]: reply,
  });
  await screen.findByText('Entró en el panel');
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Acciones');
  await userEvent.selectOptions(screen.getByLabelText('Fecha'), 'Últimos 30 días');
  await userEvent.click(await screen.findByRole('button', { name: /Tipo:.*Quitar el filtro/ }));
  await waitFor(() => {
    expect(callsTo(fetchMock, key('30d'))).toHaveLength(1);
  });
  expect(screen.queryByRole('button', { name: /Tipo:/ })).not.toBeInTheDocument();
});

it('clear all goes back to the last 7 days', async () => {
  const { fetchMock } = renderPage({
    [key('7d')]: reply,
    [key('all', '&kind=access')]: reply,
  });
  await screen.findByText('Entró en el panel');
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Entradas');
  await userEvent.selectOptions(screen.getByLabelText('Fecha'), 'Todo');
  await userEvent.click(await screen.findByRole('button', { name: 'Quitar todos' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, key('7d'))).toHaveLength(2);
  });
  expect(screen.queryByRole('button', { name: 'Quitar todos' })).not.toBeInTheDocument();
});

it('no filter chips with the default view', async () => {
  renderPage({ [key('7d')]: reply });
  await screen.findByText('Entró en el panel');
  expect(screen.queryByText('Filtros activos:')).not.toBeInTheDocument();
});
