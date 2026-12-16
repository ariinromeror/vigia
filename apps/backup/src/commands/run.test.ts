import { existsSync } from 'node:fs';
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
    const { run, calls } = fakeRun(fakeToolchain());
    const result = await runBackup({ config, db: d, run, r2, now });
    const [row] = await d.select().from(backupRuns);
    expect(result.status).toBe('ok');
    expect(row).toMatchObject({ status: 'ok', offsite: true, sizeBytes: 'AGE-CIPHERTEXT'.length });
    expect(row?.items).toEqual({ postgres: true });
    const packed = calls.find((c) => c.cmd === 'tar')?.args;
    expect(packed).toContain('vigia.dump');
    expect(packed).not.toContain('jobs.db');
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
