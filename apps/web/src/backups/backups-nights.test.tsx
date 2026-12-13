import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { backupRun, goodNights } from './backups-fixture.ts';
import { BackupsNights } from './backups-nights.tsx';
import { freezeNow } from './backups-test-helpers.tsx';
import type { BackupRun } from '@vigia/shared';

freezeNow();

const show = (history: BackupRun[]) => {
  render(<BackupsNights history={history} />);
  return within(screen.getByRole('list', { name: 'Noches de los últimos 30 días' }));
};

it('draws 30 cells and leaves the nights before the first copy empty', () => {
  const strip = show(goodNights(14));
  const cells = strip.getAllByRole('listitem');
  expect(cells).toHaveLength(30);
  expect(cells.filter((c) => c.classList.contains('uptime-day--none'))).toHaveLength(16);
  expect(cells.filter((c) => c.classList.contains('uptime-day--up'))).toHaveLength(14);
  expect(cells[29]).toHaveTextContent('30 nov: copia hecha');
  expect(cells[0]).toHaveTextContent('1 nov: sin copia');
});

it('a night kept on the server only is a warning cell, not a down one', () => {
  const history = [backupRun(0), backupRun(1, { status: 'local_only', offsite: false })];
  const cells = show(history).getAllByRole('listitem');
  expect(cells[28]).toHaveClass('uptime-day--warn');
  expect(cells[28]).toHaveTextContent('29 nov: copia solo en el servidor');
});

it('a failed night is a down cell and the legend says Falló only then', () => {
  const { unmount } = render(<BackupsNights history={goodNights(3)} />);
  expect(screen.getByText('Solo en el servidor')).toBeInTheDocument();
  expect(screen.queryByText('Falló')).toBeNull();
  unmount();
  const history = [backupRun(0, { status: 'failed', sizeBytes: null }), backupRun(1)];
  const cells = show(history).getAllByRole('listitem');
  expect(cells[29]).toHaveClass('uptime-day--down');
  expect(screen.getByText('Falló')).toBeInTheDocument();
});

it('with two runs on one night the latest one counts', () => {
  const retry = backupRun(0, { id: 'retry' });
  const failed = backupRun(0, { id: 'first', status: 'failed', startedAt: retry.startedAt });
  const cells = show([retry, failed]).getAllByRole('listitem');
  expect(cells[29]).toHaveClass('uptime-day--up');
});

it('the axis starts 29 days back and ends on Hoy', () => {
  show(goodNights(30));
  expect(screen.getByText('1 nov')).toBeInTheDocument();
  expect(screen.getByText('Hoy')).toBeInTheDocument();
});

it('names the section', () => {
  show(goodNights(2));
  expect(screen.getByRole('heading', { name: 'Últimas 30 noches' })).toBeInTheDocument();
});
