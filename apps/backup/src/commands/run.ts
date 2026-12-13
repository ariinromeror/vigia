import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { Db } from '@vigia/db';
import type { BackupConfig } from '../config.ts';
import { encryptFile } from '../crypto/age.ts';
import { dumpPostgres } from '../dump/postgres-dump.ts';
import { copySqlite } from '../dump/sqlite-copy.ts';
import { BackupError, codeOf } from '../errors.ts';
import type { RunCommand } from '../exec/run-command.ts';
import type { R2Client } from '../offsite/r2-client.ts';
import { packTar } from '../pack/archive.ts';
import { recordRun } from '../report/record-run.ts';
import type { RunRecord } from '../report/record-run.ts';
import { pruneLocal } from '../retention/local-prune.ts';

export interface RunDeps {
  config: BackupConfig;
  db: Db;
  run: RunCommand;
  /** Undefined when R2 is not configured: the copy stays local. */
  r2: Pick<R2Client, 'putObject'> | undefined;
  now: () => Date;
  log?: (message: string) => void;
}
export interface RunResult {
  status: 'ok' | 'local_only';
  file: string;
}

/** Nightly backup: dump + hot sqlite copy -> tar -> age -> local file -> R2 -> result row. */
export async function runBackup(deps: RunDeps): Promise<RunResult> {
  const { config, db, now } = deps;
  const startedAt = now();
  const day = startedAt.toISOString().slice(0, 10);
  const work = join(config.backupDir, `.work-${day}`);
  const items: Record<string, unknown> = {};
  const fail = async (err: unknown): Promise<never> => {
    const code = codeOf(err, 'BACKUP_DUMP_FAILED');
    await recordRun(db, {
      serverId: config.serverId, status: 'failed', offsite: false, items,
      errorCode: code, errorMessage: String(err instanceof Error ? err.message : err).slice(0, 500),
      startedAt, finishedAt: now(),
    });
    throw err;
  };

  let encrypted: string;
  try {
    encrypted = await buildEncryptedFile(deps, work, `vigia-${day}.tar`, items);
  } catch (err) {
    return await fail(err);
  } finally {
    await rm(work, { recursive: true, force: true });
  }

  await pruneLocal(config.backupDir, now()).catch((err: unknown) =>
    deps.log?.(`local prune failed: ${String(err)}`),
  );
  const outcome = await upload(deps, encrypted);
  const sizeBytes = (await stat(encrypted)).size;
  await recordRun(db, {
    serverId: config.serverId, status: outcome.status, sizeBytes, offsite: outcome.offsite,
    items, startedAt, finishedAt: now(), ...outcome.error,
  });
  return { status: outcome.status, file: encrypted };
}

async function buildEncryptedFile(
  deps: RunDeps, work: string, tarName: string, items: Record<string, unknown>,
): Promise<string> {
  const { config, run } = deps;
  await mkdir(work, { recursive: true });
  const names = ['vigia.dump'];
  await dumpPostgres(run, config.databaseUrl, join(work, 'vigia.dump'));
  items['postgres'] = true;
  // No job-ops on this server (an installation by someone else): nothing to copy.
  const jobsDb = join(config.jobopsDataDir, 'jobs.db');
  items['sqlite'] = existsSync(jobsDb);
  if (items['sqlite']) names.push('jobs.db');
  if (items['sqlite']) await copySqlite(jobsDb, join(work, 'jobs.db'));
  items['codexHome'] = false;
  if (config.codexHomeDir && existsSync(config.codexHomeDir)) {
    await cp(config.codexHomeDir, join(work, 'codex-home'), { recursive: true });
    names.push('codex-home');
    items['codexHome'] = true;
  }
  const tarPath = join(config.backupDir, tarName);
  try {
    await packTar(run, work, names, tarPath);
    return await encryptFile(run, tarPath, config.ageRecipient);
  } finally {
    await rm(tarPath, { force: true });
  }
}

async function upload(
  deps: RunDeps, file: string,
): Promise<{ status: 'ok' | 'local_only'; offsite: boolean; error?: Pick<RunRecord, 'errorCode' | 'errorMessage'> }> {
  if (!deps.r2) return { status: 'ok', offsite: false };
  try {
    await deps.r2.putObject(basename(file), await readFile(file));
    return { status: 'ok', offsite: true };
  } catch (err) {
    const message = err instanceof BackupError ? err.message : String(err);
    return { status: 'local_only', offsite: false, error: { errorCode: 'BACKUP_UPLOAD_FAILED', errorMessage: message.slice(0, 500) } };
  }
}
