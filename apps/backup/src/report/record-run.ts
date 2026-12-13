import { randomUUID } from 'node:crypto';
import { backupRuns, restoreTests } from '@vigia/db';
import type { Db } from '@vigia/db';
import { BackupError } from '../errors.ts';

export interface RunRecord {
  serverId: string;
  status: 'ok' | 'local_only' | 'failed';
  sizeBytes?: number;
  offsite: boolean;
  errorCode?: string;
  errorMessage?: string;
  items: Record<string, unknown>;
  startedAt: Date;
  finishedAt: Date;
}
export interface RestoreRecord {
  serverId: string;
  status: 'ok' | 'failed';
  checks: Record<string, unknown>;
  at: Date;
  backupRunId: string | null;
}

/** Writes the result row. If the database is down this is the one failure that cannot be recorded: it throws. */
export async function recordRun(db: Db, record: RunRecord): Promise<string> {
  try {
    const id = randomUUID();
    await db.insert(backupRuns).values({ id, ...record });
    return id;
  } catch (err) {
    throw new BackupError('BACKUP_RECORD_FAILED', `could not record the backup run: ${String(err)}`, { cause: err });
  }
}

export async function recordRestoreTest(db: Db, record: RestoreRecord): Promise<void> {
  try {
    await db.insert(restoreTests).values(record);
  } catch (err) {
    throw new BackupError('BACKUP_RECORD_FAILED', `could not record the restore test: ${String(err)}`, { cause: err });
  }
}
