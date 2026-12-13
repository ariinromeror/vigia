import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { applyLanguage } from '../i18n/index.ts';
import { backupRun, backupsBody, failedBody, restoreTest, localIso } from './backups-fixture.ts';
import { BackupsSummary } from './backups-summary.tsx';
import { freezeNow } from './backups-test-helpers.tsx';
import type { BackupsOverview } from '@vigia/shared';

freezeNow();

const show = (overview: BackupsOverview) => {
  render(<BackupsSummary overview={overview} />);
};
const fact = (label: string) => screen.getByText(label).nextElementSibling;

it('shows last night, its size, off-site, the restore test and the next run', () => {
  show(backupsBody());
  expect(fact('Última copia')).toHaveTextContent('hoy, 04:00 (21 min)');
  expect(fact('Tamaño')).toHaveTextContent('3,2 GB');
  expect(fact('Fuera del servidor')).toHaveTextContent('Sí, cifrada');
  expect(fact('Prueba de restauración')).toHaveTextContent('2 nov (hace 28 días)');
  expect(fact('Próxima copia')).toHaveTextContent('esta noche, 04:00');
});

it('a failed last run shows the last good copy and the next attempt', () => {
  show(failedBody());
  expect(screen.queryByText('Última copia')).toBeNull();
  expect(fact('Última copia buena')).toHaveTextContent('ayer, 04:00 (20 min)');
  expect(fact('Fuera del servidor')).toHaveTextContent('Sí, la de ayer');
  expect(fact('Próximo intento')).toHaveTextContent('hoy, 15:00');
});

it('a failed last run with an older good copy does not say yesterday', () => {
  const old = backupRun(3);
  show(failedBody({ lastOkRun: old }));
  expect(fact('Fuera del servidor')).toHaveTextContent('Sí, la última buena');
});

it('a copy that stayed on the server says so with a warning icon', () => {
  const local = backupRun(0, { status: 'local_only', offsite: false });
  show(backupsBody({ history: [local] }));
  const cell = fact('Fuera del servidor');
  expect(cell).toHaveTextContent('No: solo en el servidor');
  expect(cell?.querySelector('.status-text--warn')).not.toBeNull();
});

it('no restore test yet', () => {
  show(backupsBody({ lastRestore: null }));
  expect(fact('Prueba de restauración')).toHaveTextContent('Aún no se ha hecho');
});

it('a daytime retry is not called tonight', () => {
  show(backupsBody({ nextRunAt: localIso(11, 30, 15, 0) }));
  expect(fact('Próxima copia')).toHaveTextContent('hoy, 15:00');
});

it('writes in English', () => {
  applyLanguage('en');
  show(backupsBody({ lastRestore: restoreTest({ at: localIso(11, 2, 4, 30) }) }));
  expect(fact('Last backup')).toHaveTextContent('today, 04:00 (21 min)');
  expect(fact('Restore test')).toHaveTextContent('Nov 2 (28 days ago)');
  expect(fact('Next backup')).toHaveTextContent('tonight, 04:00');
});
