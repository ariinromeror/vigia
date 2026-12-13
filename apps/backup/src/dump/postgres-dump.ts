import type { RunCommand } from '../exec/run-command.ts';
import { BackupError } from '../errors.ts';

/** pg_dump in custom format (-Fc) into outPath; restorable with pg_restore. */
export async function dumpPostgres(run: RunCommand, databaseUrl: string, outPath: string): Promise<void> {
  const result = await run('pg_dump', ['-Fc', '-f', outPath, `--dbname=${databaseUrl}`]);
  if (result.code !== 0)
    throw new BackupError('BACKUP_DUMP_FAILED', `pg_dump exited ${String(result.code)}: ${result.stderr}`);
}
