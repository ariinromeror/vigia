import { existsSync } from 'node:fs';
import { backup, DatabaseSync } from 'node:sqlite';
import { BackupError } from '../errors.ts';

/**
 * Hot copy of a SQLite file that another process may be writing (WAL mode).
 * Uses the SQLite online backup API, then checks the copy with integrity_check.
 */
export async function copySqlite(srcPath: string, destPath: string): Promise<void> {
  if (!existsSync(srcPath)) throw new BackupError('BACKUP_SQLITE_FAILED', `sqlite source not found: ${srcPath}`);
  let src: DatabaseSync | undefined;
  try {
    src = new DatabaseSync(srcPath);
    await backup(src, destPath);
  } catch (err) {
    throw new BackupError('BACKUP_SQLITE_FAILED', `sqlite backup of ${srcPath} failed: ${String(err)}`, { cause: err });
  } finally {
    src?.close();
  }
  const verdict = integrityOf(destPath);
  if (verdict !== 'ok')
    throw new BackupError('BACKUP_SQLITE_FAILED', `sqlite copy failed integrity_check: ${verdict}`);
}

function integrityOf(path: string): string {
  const copy = new DatabaseSync(path, { readOnly: true });
  try {
    const row = copy.prepare('PRAGMA integrity_check').get();
    return String(row?.['integrity_check'] ?? 'no answer');
  } finally {
    copy.close();
  }
}
