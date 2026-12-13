import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { count, desc, eq } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { auditLog, backupRuns, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { BackupConfig } from '../config.ts';
import { decryptFile } from '../crypto/age.ts';
import { countSqliteRows } from '../dump/sqlite-count.ts';
import { BackupError, codeOf } from '../errors.ts';
import type { RunCommand } from '../exec/run-command.ts';
import type { R2Client } from '../offsite/r2-client.ts';
import { unpackTar } from '../pack/archive.ts';
import { recordRestoreTest } from '../report/record-run.ts';

export interface RestoreDeps {
  config: BackupConfig;
  /** The live database (counts to compare against; also where the result is stored). */
  db: Db;
  /** The throwaway PostgreSQL that receives the restore. */
  restoreDb: Db;
  restoreUrl: string;
  run: RunCommand;
  r2: Pick<R2Client, 'getLatestObject'>;
  /** Private age key, read from stdin by main. Only handed to `age` through its stdin. */
  identity: string;
  now: () => Date;
}

const TABLES: Record<string, PgTable> = { problems, audit_log: auditLog, backup_runs: backupRuns };
const countOf = async (db: Db, table: PgTable): Promise<number> =>
  (await db.select({ n: count() }).from(table))[0]?.n ?? 0;

/** Restores the newest R2 copy into the throwaway database and compares it with the live one. */
export async function restoreTest(deps: RestoreDeps): Promise<{ status: 'ok' }> {
  const { config, db, now } = deps;
  await mkdir(config.backupDir, { recursive: true });
  const work = await mkdtemp(join(config.backupDir, '.restore-'));
  try {
    const checks = await restoreAndCheck(deps, work);
    const ok = Object.values(checks).every((c) => typeof c !== 'object' || (c as { ok: boolean }).ok);
    await recordRestoreTest(db, {
      serverId: config.serverId, status: ok ? 'ok' : 'failed', checks, at: now(), backupRunId: await latestRunId(db),
    });
    if (!ok) throw new BackupError('RESTORE_CHECK_FAILED', `restore checks failed: ${JSON.stringify(checks)}`);
    return { status: 'ok' };
  } catch (err) {
    if (err instanceof BackupError && err.code === 'BACKUP_RECORD_FAILED') throw err;
    if (!(err instanceof BackupError && err.code === 'RESTORE_CHECK_FAILED' && err.message.startsWith('restore checks failed'))) {
      await recordRestoreTest(db, {
        serverId: config.serverId, status: 'failed', checks: { error: codeOf(err, 'RESTORE_CHECK_FAILED') },
        at: now(), backupRunId: null,
      });
    }
    throw err;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function restoreAndCheck(deps: RestoreDeps, work: string): Promise<Record<string, unknown>> {
  const { run, db, restoreDb } = deps;
  const latest = await deps.r2.getLatestObject('vigia-');
  const encPath = join(work, 'latest.tar.age');
  await writeFile(encPath, latest.body);
  await decryptFile(run, encPath, join(work, 'latest.tar'), deps.identity);
  const out = join(work, 'out');
  await mkdir(out);
  await unpackTar(run, join(work, 'latest.tar'), out);
  const pg = await run('pg_restore', ['--no-owner', '--no-privileges', '--exit-on-error', `--dbname=${deps.restoreUrl}`, join(out, 'vigia.dump')]);
  if (pg.code !== 0) throw new BackupError('RESTORE_CHECK_FAILED', `pg_restore exited ${String(pg.code)}: ${pg.stderr}`);

  const checks: Record<string, unknown> = { file: latest.key };
  for (const [name, table] of Object.entries(TABLES)) {
    const live = await countOf(db, table);
    const restored = await countOf(restoreDb, table);
    // The copy is older than the live data, so it can only have fewer rows; empty is fine only if live is empty.
    checks[name] = { live, restored, ok: restored <= live && (live === 0 || restored > 0) };
  }
  checks['jobsDbRows'] = countSqliteRows(join(out, 'jobs.db'));
  return checks;
}

async function latestRunId(db: Db): Promise<string | null> {
  const [row] = await db.select({ id: backupRuns.id }).from(backupRuns)
    .where(eq(backupRuns.offsite, true)).orderBy(desc(backupRuns.startedAt)).limit(1);
  return row?.id ?? null;
}
