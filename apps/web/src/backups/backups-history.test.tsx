import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { backupRun, goodNights } from './backups-fixture.ts';
import { BackupsHistory } from './backups-history.tsx';
import { freezeNow } from './backups-test-helpers.tsx';
import type { BackupRun } from '@vigia/shared';

freezeNow();

const show = (history: BackupRun[]) => {
  render(<BackupsHistory history={history} />);
};
const rowOf = (text: string | RegExp) =>
  within(screen.getByText(text).closest('tr') as HTMLElement);

it('lists the copies kept on the server with their night, size and time', () => {
  show(goodNights(14));
  expect(
    screen.getByRole('heading', { name: 'Copias guardadas en el servidor' }),
  ).toBeInTheDocument();
  expect(screen.getAllByRole('row')).toHaveLength(15);
  const today = rowOf(/^hoy, 30 nov/);
  expect(today.getByText('3,2 GB en 21 min')).toBeInTheDocument();
  expect(today.getByText('Bien')).toBeInTheDocument();
  expect(today.getByText('21 min', { selector: 'td' })).toBeInTheDocument();
  expect(today.getByText('3,2 GB', { selector: 'td' })).toBeInTheDocument();
  expect(today.getByText('Sí')).toBeInTheDocument();
  expect(screen.getByText('29 nov')).toBeInTheDocument();
});

it('shows 14 rows at most, the ones the server keeps', () => {
  show(goodNights(30));
  expect(screen.getAllByRole('row')).toHaveLength(15);
  expect(screen.getByText('1–14 de 14 copias')).toBeInTheDocument();
  expect(screen.getByText('Se borran solas a los 14 días')).toBeInTheDocument();
});

it('has no pager when everything fits', () => {
  show(goodNights(3));
  expect(screen.getByText('1–3 de 3 copias')).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});

it('a copy that stayed on the server says Solo en el servidor and No', () => {
  show([backupRun(0, { status: 'local_only', offsite: false })]);
  const row = rowOf(/^hoy, 30 nov/);
  expect(row.getByText('Solo en el servidor')).toBeInTheDocument();
  expect(row.getByText('No')).toBeInTheDocument();
  expect(screen.getByText('1 de 1 copia')).toBeInTheDocument();
});

it('a failed night says Falló and shows why instead of a size', () => {
  show([
    backupRun(0, {
      status: 'failed',
      sizeBytes: null,
      offsite: false,
      errorMessage: 'vigia-db no respondía',
    }),
  ]);
  const row = rowOf(/^hoy, 30 nov/);
  expect(row.getByText('Falló')).toBeInTheDocument();
  expect(row.getByText('vigia-db no respondía')).toBeInTheDocument();
  expect(row.queryByText(/GB/)).toBeNull();
});

it('the night column says it is sorted newest first', () => {
  show(goodNights(2));
  const head = screen.getByRole('columnheader', { name: /Noche/ });
  expect(head).toHaveAttribute('aria-sort', 'descending');
});
