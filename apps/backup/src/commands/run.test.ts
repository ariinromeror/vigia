import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupRuns, closeDb, createDb, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { BackupError } from '../errors.ts';
import { fakeRun, fakeToolchain, testConfig } from '../test-support/fakes.ts';
import { runBackup } from './run.ts';

let dir = '';
let db: Db | undefined;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vigia-run-'));
  await mkdir(join(dir, 'jobops'));
  const jobs = new DatabaseSync(join(dir, 'jobops/jobs.db'));
  jobs.exec('CREATE TABLE jobs (id INTEGER PRIMARY KEY); INSERT INTO jobs DEFAULT VALUES;');
  jobs.close();
});
afterEach(async () => {
  if (db) await closeDb(db).catch(() => undefined);
  db = undefined;
  await rm(dir, { recursive: true, force: true });
});

const now = () => new Date('2026-12-13T04:00:00Z');

async function setup(uploadFails = false) {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  const uploads: string[] = [];
  const r2 = {
    putObject: (key: string): Promise<void> => {
      if (uploadFails) return Promise.reject(new BackupError('BACKUP_UPLOAD_FAILED', 'r2 down'));
      uploads.push(key);
      return Promise.resolve();
    },
  };
  const config = { ...testConfig(dir), serverId: server?.id ?? '' };
  return { d: db, config, r2, uploads };
}

describe('runBackup', () => {
  it('run writes ok row with size and offsite=true', async () => {
    const { d, config, r2, uploads } = await setup();
    const { run } = fakeRun(fakeToolchain());
    const result = await runBackup({ config, db: d, run, r2, now });
    const [row] = await d.select().from(backupRuns);
    expect(result.status).toBe('ok');
    expect(row).toMatchObject({ status: 'ok', offsite: true, sizeBytes: 'AGE-CIPHERTEXT'.length });
    expect(row?.items).toMatchObject({ postgres: true, sqlite: true, codexHome: false });
    expect(uploads).toEqual(['vigia-2026-12-13.tar.age']);
    // Only the encrypted file stays; the working folder and the plain tar are gone.
    expect(await readdir(config.backupDir)).toEqual(['vigia-2026-12-13.tar.age']);
  });

  it('upload failure keeps local copy as local_only', async () => {
    const { d, config, r2 } = await setup(true);
    const { run } = fakeRun(fakeToolchain());
    const result = await runBackup({ config, db: d, run, r2, now });
    const [row] = await d.select().from(backupRuns);
    expect(result.status).toBe('local_only');
    expect(row).toMatchObject({ status: 'local_only', offsite: false, errorCode: 'BACKUP_UPLOAD_FAILED' });
    expect(existsSync(join(config.backupDir, 'vigia-2026-12-13.tar.age'))).toBe(true);
  });

  it('includes the codex-home folder when it exists', async () => {
    const { d, config, r2 } = await setup();
    await mkdir(join(dir, 'codex'));
    await writeFile(join(dir, 'codex/token'), 't');
    const { run, calls } = fakeRun(fakeToolchain());
    await runBackup({ config: { ...config, codexHomeDir: join(dir, 'codex') }, db: d, run, r2, now });
    expect(calls.find((c) => c.cmd === 'tar')?.args).toContain('codex-home');
    expect((await d.select().from(backupRuns))[0]?.items).toMatchObject({ codexHome: true });
  });

  it('a failed dump records a failed row, cleans up and rethrows', async () => {
    const { d, config, r2, uploads } = await setup();
    const { run } = fakeRun(({ cmd }) =>
      cmd === 'pg_dump' ? { code: 1, stderr: 'server closed the connection' } : undefined,
    );
    await expect(runBackup({ config, db: d, run, r2, now })).rejects.toMatchObject({
      code: 'BACKUP_DUMP_FAILED',
    });
    const [row] = await d.select().from(backupRuns);
    expect(row).toMatchObject({ status: 'failed', errorCode: 'BACKUP_DUMP_FAILED', offsite: false });
    expect(uploads).toEqual([]);
    expect(await readdir(config.backupDir)).toEqual([]);
  });

  it('a missing jobs.db is skipped and the backup is still ok', async () => {
    const { d, config, r2 } = await setup();
    await rm(join(dir, 'jobops/jobs.db'));
    const { run } = fakeRun(fakeToolchain());
    const result = await runBackup({ config, db: d, run, r2, now });
    const [row] = await d.select().from(backupRuns);
    expect(result.status).toBe('ok');
    expect(row?.items).toMatchObject({ postgres: true, sqlite: false });
  });

  it('with no R2 configured the run is ok and offsite is false', async () => {
    const { d, config } = await setup();
    const { run } = fakeRun(fakeToolchain());
    const withoutR2 = { ...config };
    delete withoutR2.r2;
    const result = await runBackup({ config: withoutR2, db: d, run, r2: undefined, now });
    const [row] = await d.select().from(backupRuns);
    expect(result.status).toBe('ok');
    expect(row).toMatchObject({ status: 'ok', offsite: false, errorCode: null });
    expect(existsSync(join(config.backupDir, 'vigia-2026-12-13.tar.age'))).toBe(true);
  });

  it('database down after a good copy fails with BACKUP_RECORD_FAILED and keeps the file', async () => {
    const { d, config, r2 } = await setup();
    await closeDb(d);
    const { run } = fakeRun(fakeToolchain());
    await expect(runBackup({ config, db: d, run, r2, now })).rejects.toMatchObject({
      code: 'BACKUP_RECORD_FAILED',
    });
    expect((await stat(join(config.backupDir, 'vigia-2026-12-13.tar.age'))).size).toBeGreaterThan(0);
  });
});
