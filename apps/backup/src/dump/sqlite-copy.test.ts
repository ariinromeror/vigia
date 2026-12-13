import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copySqlite } from './sqlite-copy.ts';
import { countSqliteRows } from './sqlite-count.ts';

let dir = '';
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vigia-sqlite-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('copySqlite', () => {
  it('sqlite copy of a db with open wal passes integrity_check', async () => {
    const src = new DatabaseSync(join(dir, 'jobs.db'));
    src.exec('PRAGMA journal_mode = WAL; CREATE TABLE jobs (id INTEGER PRIMARY KEY, t TEXT);');
    for (let i = 0; i < 50; i++) src.prepare('INSERT INTO jobs (t) VALUES (?)').run(`job ${String(i)}`);
    // The source stays open with a pending WAL while the copy runs.
    await copySqlite(join(dir, 'jobs.db'), join(dir, 'copy.db'));
    src.close();
    const copy = new DatabaseSync(join(dir, 'copy.db'));
    expect(copy.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
    copy.close();
    expect(countSqliteRows(join(dir, 'copy.db'))).toBe(50);
  });

  it('fails with BACKUP_SQLITE_FAILED when the source does not exist', async () => {
    await expect(copySqlite(join(dir, 'nope.db'), join(dir, 'c.db'))).rejects.toMatchObject({
      code: 'BACKUP_SQLITE_FAILED',
    });
  });

  it('fails with BACKUP_SQLITE_FAILED when the source is not a database', async () => {
    await writeFile(join(dir, 'bad.db'), 'this is not sqlite '.repeat(100));
    await expect(copySqlite(join(dir, 'bad.db'), join(dir, 'c.db'))).rejects.toMatchObject({
      code: 'BACKUP_SQLITE_FAILED',
    });
  });
});

describe('countSqliteRows', () => {
  it('fails with RESTORE_CHECK_FAILED when the file is not a database', async () => {
    await writeFile(join(dir, 'bad.db'), 'garbage '.repeat(100));
    expect(() => countSqliteRows(join(dir, 'bad.db'))).toThrow(expect.objectContaining({ code: 'RESTORE_CHECK_FAILED' }));
  });
});
