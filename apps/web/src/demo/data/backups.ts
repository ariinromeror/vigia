import type { BackupRun, BackupsOverview } from '@vigia/shared';
import { DAY_MS, GB, MINUTE_MS, isoAt } from './time.ts';

export type BackupsScenario = 'healthy' | 'failed' | 'local-only' | 'empty';

const NIGHTS = 14;
const RUN_MS = 20 * MINUTE_MS;

/** The 04:00 backup that has already finished by `now` (today's, or yesterday's before 04:20). */
function lastBackupStart(now: number): Date {
  const start = new Date(now);
  start.setHours(4, 0, 0, 0);
  if (start.getTime() + RUN_MS > now) start.setDate(start.getDate() - 1);
  return start;
}

/** The backup of `nightsAgo` nights before the last one (20 minutes long). Override what matters. */
function run(now: number, nightsAgo: number, patch: Partial<BackupRun> = {}): BackupRun {
  const start = lastBackupStart(now);
  start.setDate(start.getDate() - nightsAgo);
  return {
    id: `run-${String(nightsAgo)}`,
    status: 'ok',
    sizeBytes: Math.round(3.2 * GB),
    offsite: true,
    errorCode: null,
    errorMessage: null,
    items: {},
    startedAt: start.toISOString(),
    finishedAt: isoAt(start.getTime() + RUN_MS),
    ...patch,
  };
}

const FAILED: Partial<BackupRun> = {
  status: 'failed',
  sizeBytes: null,
  offsite: false,
  errorCode: 'db_unreachable',
  errorMessage: 'A las 04:00 vigia-db no respondía y no se pudo leer la base de datos.',
};
const LOCAL_ONLY: Partial<BackupRun> = { status: 'local_only', offsite: false };

/** GET /api/backups for one of the four stories: healthy, failed, local-only or empty. */
export function demoBackups(scenario: BackupsScenario, now: number): BackupsOverview {
  const nights = Array.from({ length: NIGHTS }, (_, index) => run(now, index));
  if (scenario === 'failed') nights[0] = run(now, 0, FAILED);
  if (scenario === 'local-only') nights[0] = run(now, 0, LOCAL_ONLY);
  if (scenario === 'empty') nights.length = 0;
  const nextRun = lastBackupStart(now);
  nextRun.setDate(nextRun.getDate() + 1);
  return {
    lastRun: nights[0] ?? null,
    lastOkRun: nights.find((night) => night.status === 'ok') ?? null,
    nextRunAt: nextRun.toISOString(),
    lastRestore:
      scenario === 'empty'
        ? null
        : { id: 'restore-1', at: isoAt(now - 28 * DAY_MS), backupRunId: null, status: 'ok', checks: {} },
    history: nights,
  };
}
