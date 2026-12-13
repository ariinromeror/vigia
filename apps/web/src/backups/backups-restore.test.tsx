import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { localIso, restoreTest } from './backups-fixture.ts';
import { BackupsRestore } from './backups-restore.tsx';
import { freezeNow } from './backups-test-helpers.tsx';
import type { RestoreTest } from '@vigia/shared';

freezeNow();

const show = (lastRestore: RestoreTest | null) => {
  render(<BackupsRestore lastRestore={lastRestore} />);
};
const DUE = 'Toca la prueba de este mes. Si pasa la fecha, te llegará un aviso.';

it('a recent good test says when it was and nothing is due', () => {
  show(restoreTest());
  expect(screen.getByText(/El 2 nov se recuperó una copia/)).toBeInTheDocument();
  expect(screen.getByText('Una vez al mes')).toBeInTheDocument();
  expect(screen.queryByText(DUE)).toBeNull();
});

it('a failed test says so', () => {
  show(restoreTest({ status: 'failed' }));
  expect(screen.getByText(/la prueba de restauración falló/)).toBeInTheDocument();
});

it('no test yet asks for this month test', () => {
  show(null);
  expect(
    screen.getByText('Todavía no se ha hecho ninguna prueba de restauración.'),
  ).toBeInTheDocument();
  expect(screen.getByText(DUE)).toBeInTheDocument();
});

it('a test older than 30 days asks for this month test', () => {
  show(restoreTest({ at: localIso(10, 20, 4, 30) }));
  expect(screen.getByText(DUE)).toBeInTheDocument();
});

it('a test exactly 30 days old is not yet due', () => {
  show(restoreTest({ at: localIso(10, 31, 4, 30) }));
  expect(screen.queryByText(DUE)).toBeNull();
});
