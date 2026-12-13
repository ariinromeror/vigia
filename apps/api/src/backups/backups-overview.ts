import { and, desc, eq } from 'drizzle-orm';
import { backupRuns, restoreTests } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { BackupRun, BackupsOverview, RestoreTest } from '@vigia/shared';
import { nextBackupAt } from './next-run.ts';

const HISTORY_SIZE = 30;
const BACKUP_HOUR = 4;

function toRun(row: typeof backupRuns.$inferSelect): BackupRun {
  return {
    id: row.id,
    status: row.status as BackupRun['status'],
    sizeBytes: row.sizeBytes,
    offsite: row.offsite,
    errorCode: row.errorCode,
    errorMessage: row.errorMessage,
    items: row.items as Record<string, unknown>,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt.toISOString(),
  };
}

function toRestore(row: typeof restoreTests.$inferSelect): RestoreTest {
  return {
    id: row.id,
    at: row.at.toISOString(),
    backupRunId: row.backupRunId,
    status: row.status as RestoreTest['status'],
    checks: row.checks as Record<string, unknown>,
  };
}

/** Latest backup state, the next scheduled run and the last 30 runs. */
export async function readBackupsOverview(
  db: Db,
  serverId: string,
  now: Date,
  timeZone: string,
): Promise<BackupsOverview> {
  const history = await db
    .select()
    .from(backupRuns)
    .where(eq(backupRuns.serverId, serverId))
    .orderBy(desc(backupRuns.startedAt))
    .limit(HISTORY_SIZE);
  const [lastOk] = await db
    .select()
    .from(backupRuns)
    .where(and(eq(backupRuns.serverId, serverId), eq(backupRuns.status, 'ok')))
    .orderBy(desc(backupRuns.startedAt))
    .limit(1);
  const [restore] = await db
    .select()
    .from(restoreTests)
    .where(eq(restoreTests.serverId, serverId))
    .orderBy(desc(restoreTests.at))
    .limit(1);
  return {
    lastRun: history[0] ? toRun(history[0]) : null,
    lastOkRun: lastOk ? toRun(lastOk) : null,
    nextRunAt: nextBackupAt(now, BACKUP_HOUR, timeZone).toISOString(),
    lastRestore: restore ? toRestore(restore) : null,
    history: history.map(toRun),
  };
}
