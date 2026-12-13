import type { BackupRun, BackupsOverview, RestoreTest } from '@vigia/shared';

const GB = 1024 ** 3;

/** A local date and time as an ISO string: tests do not depend on the machine's time zone. */
export const localIso = (month: number, day: number, hour: number, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute).toISOString();

/** The frozen "now" of the backups tests: Monday 30 November 2026, 12:00 local. */
export const NOW = new Date(2026, 10, 30, 12, 0);

/** The 04:00 backup of `daysAgo` days before the 30th; takes 20 minutes. Override what matters. */
export function backupRun(daysAgo = 0, patch: Partial<BackupRun> = {}): BackupRun {
  return {
    id: `run-${String(daysAgo)}`,
    status: 'ok',
    sizeBytes: Math.round(3.2 * GB),
    offsite: true,
    errorCode: null,
    errorMessage: null,
    items: {},
    startedAt: localIso(11, 30 - daysAgo, 4, 0),
    finishedAt: localIso(11, 30 - daysAgo, 4, 20 + (daysAgo === 0 ? 1 : 0)),
    ...patch,
  };
}

export function restoreTest(patch: Partial<RestoreTest> = {}): RestoreTest {
  return {
    id: 'restore-1',
    at: localIso(11, 2, 4, 30),
    backupRunId: null,
    status: 'ok',
    checks: {},
    ...patch,
  };
}

/** `count` good nights, the newest first (today, yesterday, ...). */
export const goodNights = (count: number) => Array.from({ length: count }, (_, i) => backupRun(i));

/** What the API answers when every night was fine. Pass `history` to change the nights. */
export function backupsBody(patch: Partial<BackupsOverview> = {}): BackupsOverview {
  const history = patch.history ?? goodNights(14);
  return {
    lastRun: history[0] ?? null,
    lastOkRun: history.find((run) => run.status === 'ok') ?? null,
    nextRunAt: localIso(12, 1, 4, 0),
    lastRestore: restoreTest(),
    history,
    ...patch,
  };
}

/** Last night's backup failed; the one before it is fine. */
export function failedBody(patch: Partial<BackupsOverview> = {}): BackupsOverview {
  const failed = backupRun(0, {
    status: 'failed',
    sizeBytes: null,
    offsite: false,
    errorCode: 'db_unreachable',
    errorMessage: 'A las 04:00 vigia-db no respondía y no se pudo leer la base de datos.',
  });
  return backupsBody({
    history: [failed, ...goodNights(14).slice(1)],
    nextRunAt: localIso(11, 30, 15, 0),
    ...patch,
  });
}
