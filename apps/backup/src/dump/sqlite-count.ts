import { DatabaseSync } from 'node:sqlite';
import { BackupError } from '../errors.ts';

/** Total rows across all user tables of a SQLite file; used by restore-test as a sanity check. */
export function countSqliteRows(path: string): number {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(path, { readOnly: true });
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all();
    let total = 0;
    for (const t of tables) {
      const name = String(t['name']).replaceAll('"', '""');
      const row = db.prepare(`SELECT count(*) AS n FROM "${name}"`).get();
      total += Number(row?.['n'] ?? 0);
    }
    return total;
  } catch (err) {
    throw new BackupError('RESTORE_CHECK_FAILED', `restored jobs.db unreadable: ${String(err)}`, { cause: err });
  } finally {
    db?.close();
  }
}
