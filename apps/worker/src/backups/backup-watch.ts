import { and, desc, eq, gte } from 'drizzle-orm';
import { backupRuns, getRuleConfig, raiseAlert, restoreTests, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ScheduledJobError } from '../errors.ts';

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
/** Failed runs older than this are not announced again; the rule silence is longer, so each run speaks once. */
const FAILED_WINDOW_MS = 48 * HOUR_MS;

export interface BackupWatchOptions {
  db: Db;
  serverId: string;
  now: Date;
  log: (message: string) => void;
}

async function raiseForFailedRuns(o: BackupWatchOptions): Promise<void> {
  const runs = await o.db
    .select()
    .from(backupRuns)
    .where(and(eq(backupRuns.serverId, o.serverId), gte(backupRuns.finishedAt, new Date(o.now.getTime() - FAILED_WINDOW_MS))));
  for (const run of runs) {
    if (run.status === 'ok') continue;
    await raiseAlert(o.db, o.serverId, { rule: 'backup-failed', subject: run.id, app: null, vars: {}, url: '/backups' }, o.now);
  }
}

/** Server creation time: the clock starts there when there has never been a good run or restore. */
async function createdAt(o: BackupWatchOptions): Promise<Date> {
  const [server] = await o.db.select().from(servers).where(eq(servers.id, o.serverId));
  return server?.createdAt ?? o.now;
}

async function raiseIfBackupLate(o: BackupWatchOptions): Promise<void> {
  const { params } = await getRuleConfig(o.db, o.serverId, 'backup-late');
  const hours = params.hours ?? 26;
  const [lastOk] = await o.db
    .select()
    .from(backupRuns)
    .where(and(eq(backupRuns.serverId, o.serverId), eq(backupRuns.status, 'ok')))
    .orderBy(desc(backupRuns.finishedAt))
    .limit(1);
  const since = lastOk?.finishedAt ?? (await createdAt(o));
  if (o.now.getTime() - since.getTime() <= hours * HOUR_MS) return;
  await raiseAlert(o.db, o.serverId, { rule: 'backup-late', subject: 'late', app: null, vars: { hours }, url: '/backups' }, o.now);
}

async function raiseIfRestoreDue(o: BackupWatchOptions): Promise<void> {
  const { params } = await getRuleConfig(o.db, o.serverId, 'restore-due');
  const days = params.days ?? 35;
  const [lastOk] = await o.db
    .select()
    .from(restoreTests)
    .where(and(eq(restoreTests.serverId, o.serverId), eq(restoreTests.status, 'ok')))
    .orderBy(desc(restoreTests.at))
    .limit(1);
  const since = lastOk?.at ?? (await createdAt(o));
  if (o.now.getTime() - since.getTime() <= days * DAY_MS) return;
  await raiseAlert(o.db, o.serverId, { rule: 'restore-due', subject: 'restore', app: null, vars: { days }, url: '/backups' }, o.now);
}

/** Reads backup_runs and restore_tests and raises backup-failed, backup-late and restore-due. Never throws. */
export async function runBackupWatch(o: BackupWatchOptions): Promise<void> {
  try {
    await raiseForFailedRuns(o);
    await raiseIfBackupLate(o);
    await raiseIfRestoreDue(o);
  } catch (error) {
    const cause = new ScheduledJobError('BACKUP_WATCH_FAILED', 'backups: watch failed', { cause: error });
    o.log(`worker: ${cause.code} (${error instanceof Error ? error.name : 'error'})`);
  }
}
