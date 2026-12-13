import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';

const DAY_MS = 86_400_000;
export const KEEP_DAYS = 14;
/** The only files this program ever deletes. */
const BACKUP_FILE = /^vigia-\d{4}-\d{2}-\d{2}\.tar\.age$/;

/** Deletes vigia-YYYY-MM-DD.tar.age files older than 14 days; returns their names. Touches nothing else. */
export async function pruneLocal(dir: string, now: Date): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const deleted: string[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !BACKUP_FILE.test(entry.name)) continue;
    const info = await stat(join(dir, entry.name));
    if (now.getTime() - info.mtimeMs <= KEEP_DAYS * DAY_MS) continue;
    await rm(join(dir, entry.name));
    deleted.push(entry.name);
  }
  return deleted;
}
