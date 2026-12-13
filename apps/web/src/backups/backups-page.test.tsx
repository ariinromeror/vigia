import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { applyLanguage } from '../i18n/index.ts';
import { backupRun, backupsBody, failedBody, goodNights } from './backups-fixture.ts';
import { BACKUPS_KEY, freezeNow, renderPage, reply } from './backups-test-helpers.tsx';

freezeNow();

const EMPTY = backupsBody({ history: [], lastOkRun: null, lastRestore: null });

it('empty: says there are no copies yet and what happens tonight', async () => {
  renderPage(reply(EMPTY));
  expect(await screen.findByText('Aún no hay copias')).toBeInTheDocument();
  expect(screen.getByText(/Esta noche a las 04:00 se hará la primera copia/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Copias', level: 1 })).toBeInTheDocument();
  expect(screen.queryByText('Al día')).toBeNull();
  expect(screen.queryByRole('tablist')).toBeNull();
});

it('while loading it says so', () => {
  renderPage(reply(backupsBody()));
  expect(screen.getByText('Cargando las copias…')).toBeInTheDocument();
});

it('up to date: green badge, facts, no alert, Resumen selected', async () => {
  renderPage(reply(backupsBody()));
  expect(await screen.findByText('Al día')).toHaveClass('badge--ok');
  expect(screen.getByText('hoy, 04:00 (21 min)')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('tab', { name: 'Resumen' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tab', { name: 'Historial' })).toHaveAttribute('aria-selected', 'false');
  expect(screen.getByRole('heading', { name: 'Últimas 30 noches' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Prueba de restauración' })).toBeInTheDocument();
});

it('failed last night: red badge, alert with the reason, link and the last good copy', async () => {
  renderPage(reply(failedBody()));
  expect(await screen.findByText('Falló anoche')).toHaveClass('badge--bad');
  const alert = screen.getByRole('alert');
  expect(within(alert).getByText('La copia de anoche no se hizo')).toBeInTheDocument();
  expect(within(alert).getByText(/vigia-db no respondía/)).toBeInTheDocument();
  expect(within(alert).getByRole('link', { name: 'Ver el problema' })).toHaveAttribute(
    'href',
    '/problems',
  );
  expect(screen.getByText('Última copia buena')).toBeInTheDocument();
  expect(screen.getByText('Próximo intento')).toBeInTheDocument();
});

it('failed without a message uses a plain sentence', async () => {
  const failed = backupRun(0, { status: 'failed', sizeBytes: null, errorMessage: null });
  renderPage(reply(failedBody({ lastRun: failed, history: [failed] })));
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByText(/No se pudo guardar la copia/)).toBeInTheDocument();
});

it('only on the server: warning badge', async () => {
  const local = backupRun(0, { status: 'local_only', offsite: false });
  renderPage(reply(backupsBody({ history: [local, ...goodNights(3).slice(1)] })));
  expect(await screen.findByText('Solo en el servidor', { selector: '.badge' })).toHaveClass(
    'badge--warn',
  );
  expect(screen.getByText('No: solo en el servidor')).toBeInTheDocument();
});

it('Historial tab shows the table and Resumen brings the summary back', async () => {
  renderPage(reply(backupsBody()));
  await screen.findByText('Al día');
  await userEvent.click(screen.getByRole('tab', { name: 'Historial' }));
  expect(
    screen.getByRole('heading', { name: 'Copias guardadas en el servidor' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Últimas 30 noches' })).toBeNull();
  expect(screen.getByRole('tab', { name: 'Historial' })).toHaveAttribute('aria-selected', 'true');
  await userEvent.click(screen.getByRole('tab', { name: 'Resumen' }));
  expect(screen.getByRole('heading', { name: 'Últimas 30 noches' })).toBeInTheDocument();
});

it('opens straight on Historial with ?tab=history', async () => {
  renderPage(reply(backupsBody()), '/?tab=history');
  expect(
    await screen.findByRole('heading', { name: 'Copias guardadas en el servidor' }),
  ).toBeInTheDocument();
});

it('network error offers to try again', async () => {
  let calls = 0;
  renderPage({
    [BACKUPS_KEY]: () => {
      calls += 1;
      return calls === 1 ? { status: 500 } : { status: 200, body: backupsBody() };
    },
  });
  const alert = await screen.findByRole('alert');
  expect(within(alert).getByText('No se han podido cargar las copias')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Al día')).toBeInTheDocument();
});

it('writes in English', async () => {
  applyLanguage('en');
  renderPage(reply(backupsBody()));
  expect(await screen.findByText('Up to date')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Backups', level: 1 })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'History' })).toBeInTheDocument();
});
