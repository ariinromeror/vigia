import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { auditBody, auditEntry } from './audit-fixture.ts';
import { freezeNow, key, renderPage } from './audit-test-helpers.tsx';

freezeNow();

const at = (day: number, hour: number, minute: number) =>
  new Date(2026, 10, day, hour, minute).toISOString();
const tenEntries = (from: number) =>
  Array.from({ length: 10 }, (_, i) =>
    auditEntry({ id: `e${String(from + i)}`, at: at(30, 11, 59 - i) }),
  );

it('rows newest first', async () => {
  renderPage({
    [key('7d')]: () => ({
      status: 200,
      body: auditBody([
        auditEntry({ id: 'new', at: at(30, 10, 31), event: 'login.ok' }),
        auditEntry({
          id: 'mid',
          at: at(29, 18, 12),
          event: 'action.done',
          target: 'web',
          detail: { action: 'restart' },
        }),
        auditEntry({ id: 'old', at: at(27, 20, 15), event: 'logout' }),
      ]),
    }),
  });
  await screen.findByText('Entró en el panel');
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows.map((row) => within(row).getAllByRole('cell')[0]?.textContent)).toEqual([
    'hoy 10:31',
    'ayer 18:12',
    '27 nov 20:15',
  ]);
  expect(
    within(rows[1] as HTMLElement).getAllByText('Reinició la app web, con código'),
  ).toHaveLength(1);
  expect(within(rows[1] as HTMLElement).getByText('Hecho')).toBeInTheDocument();
});

it('kind filter changes the query', async () => {
  const { fetchMock } = renderPage({
    [key('7d')]: () => ({ status: 200, body: auditBody([auditEntry()]) }),
    [key('7d', '&kind=settings')]: () => ({
      status: 200,
      body: auditBody([auditEntry({ event: 'notify.changed', detail: { to: 'off' } })]),
    }),
  });
  await screen.findByText('Entró en el panel');
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Cambios de ajustes');
  await waitFor(() => {
    expect(callsTo(fetchMock, key('7d', '&kind=settings'))).toHaveLength(1);
  });
  expect(await screen.findByText('Apagó todos los avisos')).toBeInTheDocument();
});

it('empty filtered view offers to clear filters', async () => {
  const { fetchMock } = renderPage({
    [key('7d')]: () => ({ status: 200, body: auditBody([auditEntry()]) }),
    [key('today', '&kind=settings')]: () => ({ status: 200, body: auditBody([]) }),
  });
  await screen.findByText('Entró en el panel');
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Cambios de ajustes');
  await userEvent.selectOptions(screen.getByLabelText('Fecha'), 'Hoy');
  expect(await screen.findByText('Hoy no ha cambiado ningún ajuste')).toBeInTheDocument();
  expect(screen.getByText('0 líneas')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Ver los últimos 7 días' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Quitar los filtros' }));
  expect(await screen.findByText('Entró en el panel')).toBeInTheDocument();
  expect(callsTo(fetchMock, key('7d'))).toHaveLength(2);
});

it('pager shows range and total', async () => {
  const { fetchMock } = renderPage({
    [key('7d')]: () => ({ status: 200, body: auditBody(tenEntries(0), 46, 1) }),
    [key('7d', '&page=2')]: () => ({ status: 200, body: auditBody(tenEntries(10), 46, 2) }),
  });
  expect(await screen.findByText('1–10 de 46 líneas')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  expect(await screen.findByText('11–20 de 46 líneas')).toBeInTheDocument();
  expect(callsTo(fetchMock, key('7d', '&page=2'))).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeEnabled();
});

it('server rows say the server itself', async () => {
  renderPage({
    [key('7d')]: () => ({
      status: 200,
      body: auditBody([
        auditEntry({
          event: 'maintenance.ended',
          actor: 'vigia',
          device: null,
          detail: { reason: 'auto', scope: 'all' },
        }),
      ]),
    }),
  });
  const cell = await screen.findByText('el propio servidor', { selector: 'td *, td' });
  expect(cell.closest('tr')).toHaveTextContent(
    'Terminó el mantenimiento de todo el servidor (fin automático)',
  );
});

it('a failed load offers to try again', async () => {
  let calls = 0;
  renderPage({
    [key('7d')]: () => {
      calls += 1;
      return calls === 1 ? { status: 500 } : { status: 200, body: auditBody([auditEntry()]) };
    },
  });
  expect(await screen.findByText('No se ha podido cargar la auditoría')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Volver a intentarlo' }));
  expect(await screen.findByText('Entró en el panel')).toBeInTheDocument();
});
