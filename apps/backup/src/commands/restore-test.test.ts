import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupRuns, closeDb, createDb, restoreTests, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { BackupError } from '../errors.ts';
import { fakeRun, testConfig } from '../test-support/fakes.ts';
import { restoreTest } from './restore-test.ts';

const IDENTITY = 'AGE-SECRET-KEY-TESTONLYNOTREAL';
const at = new Date('2026-12-13T04:00:00Z');
let dir = '';
const dbs: Db[] = [];
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vigia-restore-'));
});
afterEach(async () => {
  for (const d of dbs.splice(0)) await closeDb(d).catch(() => undefined);
  await rm(dir, { recursive: true, force: true });
});

async function newDb(): Promise<Db> {
  const d = await createDb({ nodeEnv: 'test' });
  dbs.push(d);
  await runMigrations(d);
  return d;
}
async function addRuns(d: Db, n: number): Promise<string> {
  const [server] = await d.select().from(servers);
  const serverId = server?.id ?? '';
  for (let i = 0; i < n; i++)
    await d.insert(backupRuns).values({ serverId, status: 'ok', offsite: true, startedAt: at, finishedAt: at });
  return serverId;
}

/** Emulates age -d by writing the tar; `inCopy` are extra files that tar -x leaves behind. */
const restoreToolchain = (inCopy: string[] = []) =>
  fakeRun(async ({ cmd, args }) => {
    if (cmd === 'age') await writeFile(args[args.indexOf('-o') + 1] ?? '', 'TAR');
    if (cmd === 'tar') for (const name of inCopy) await writeFile(join(args[args.indexOf('-C') + 1] ?? '', name), 'old data');
  });

const LATEST_NAME = ['vigia', '2026-12-13.tar.age'].join('-');
const r2 = { getLatestObject: () => Promise.resolve({ key: LATEST_NAME, body: Buffer.from('CIPHER') }) };

async function setup(liveRuns: number, restoredRuns: number) {
  const live = await newDb();
  const restored = await newDb();
  const serverId = await addRuns(live, liveRuns);
  await addRuns(restored, restoredRuns);
  const config = { ...testConfig(dir), serverId };
  return { live, restored, config };
}

describe('restoreTest', () => {
  it('restores, compares counts and records an ok test', async () => {
    const { live, restored, config } = await setup(3, 2);
    const { run, calls } = restoreToolchain();
    const result = await restoreTest({ config, db: live, restoreDb: restored, restoreUrl: 'postgres://restore', run, r2, identity: IDENTITY, now: () => at });
    const [row] = await live.select().from(restoreTests);
    expect(result.status).toBe('ok');
    expect(row?.status).toBe('ok');
    expect(row?.checks).toMatchObject({ backup_runs: { live: 3, restored: 2, ok: true } });
    expect(row?.checks).not.toHaveProperty('jobsDbRows');
    expect(calls.find((c) => c.cmd === 'pg_restore')?.args).toContain('--dbname=postgres://restore');
    expect(calls.find((c) => c.cmd === 'pg_restore')?.args).toContain('--no-privileges');
  });

  it('an old copy that still brings jobs.db restores the same', async () => {
    const { live, restored, config } = await setup(1, 1);
    const { run } = restoreToolchain(['jobs.db']);
    const result = await restoreTest({ config, db: live, restoreDb: restored, restoreUrl: 'postgres://r', run, r2, identity: IDENTITY, now: () => at });
    expect(result.status).toBe('ok');
  });

  it('restore reads identity from stdin and never writes it', async () => {
    const { live, restored, config } = await setup(1, 1);
    const { run, calls } = restoreToolchain();
    await restoreTest({ config, db: live, restoreDb: restored, restoreUrl: 'postgres://restore', run, r2, identity: IDENTITY, now: () => at });
    const decrypt = calls.find((c) => c.cmd === 'age');
    expect(decrypt?.stdin).toBe(IDENTITY);
    expect(decrypt?.args).toContain('-');
    expect(calls.some((c) => c.args.join(' ').includes(IDENTITY))).toBe(false);
    const files = await readdir(dir, { recursive: true, withFileTypes: true });
    for (const f of files.filter((e) => e.isFile()))
      expect(await readFile(join(f.parentPath, f.name))).not.toContain(IDENTITY);
    expect(JSON.stringify(await live.select().from(restoreTests))).not.toContain(IDENTITY);
  });

  it('more restored rows than live fails with RESTORE_CHECK_FAILED and records a failed test', async () => {
    const { live, restored, config } = await setup(1, 4);
    const { run } = restoreToolchain();
    await expect(
      restoreTest({ config, db: live, restoreDb: restored, restoreUrl: 'postgres://r', run, r2, identity: IDENTITY, now: () => at }),
    ).rejects.toMatchObject({ code: 'RESTORE_CHECK_FAILED' });
    expect((await live.select().from(restoreTests))[0]?.status).toBe('failed');
  });

  it('a download failure is recorded and rethrown by name', async () => {
    const { live, restored, config } = await setup(1, 1);
    const down = { getLatestObject: () => Promise.reject(new BackupError('RESTORE_DOWNLOAD_FAILED', 'empty')) };
    const { run } = restoreToolchain();
    await expect(
      restoreTest({ config, db: live, restoreDb: restored, restoreUrl: 'postgres://r', run, r2: down, identity: IDENTITY, now: () => at }),
    ).rejects.toMatchObject({ code: 'RESTORE_DOWNLOAD_FAILED' });
    const [row] = await live.select().from(restoreTests);
    expect(row).toMatchObject({ status: 'failed', checks: { error: 'RESTORE_DOWNLOAD_FAILED' } });
  });

  it('a failing pg_restore fails with RESTORE_CHECK_FAILED', async () => {
    const { live, restored, config } = await setup(1, 1);
    const { run } = fakeRun(async ({ cmd, args }) => {
      if (cmd === 'age') await writeFile(args[args.indexOf('-o') + 1] ?? '', 'TAR');
      if (cmd === 'tar') await mkdir(args[args.indexOf('-C') + 1] ?? '', { recursive: true });
      if (cmd === 'pg_restore') return { code: 1, stderr: 'bad dump' };
    });
    await expect(
      restoreTest({ config, db: live, restoreDb: restored, restoreUrl: 'postgres://r', run, r2, identity: IDENTITY, now: () => at }),
    ).rejects.toMatchObject({ code: 'RESTORE_CHECK_FAILED' });
  });
});
