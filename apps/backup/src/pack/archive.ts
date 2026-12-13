import type { RunCommand } from '../exec/run-command.ts';
import { BackupError } from '../errors.ts';

/** tar of `names` (relative to baseDir) into outTar. */
export async function packTar(run: RunCommand, baseDir: string, names: string[], outTar: string): Promise<void> {
  const r = await run('tar', ['-cf', outTar, '-C', baseDir, ...names]);
  if (r.code !== 0) throw new BackupError('BACKUP_DUMP_FAILED', `tar pack exited ${String(r.code)}: ${r.stderr}`);
}

/** Extracts a tar into destDir (which must exist). */
export async function unpackTar(run: RunCommand, tarPath: string, destDir: string): Promise<void> {
  const r = await run('tar', ['-xf', tarPath, '-C', destDir]);
  if (r.code !== 0) throw new BackupError('RESTORE_CHECK_FAILED', `tar unpack exited ${String(r.code)}: ${r.stderr}`);
}
