import { describe, expect, it } from 'vitest';
import { closeDb, createDb } from '@vigia/db';
import { BackupError } from './errors.ts';
import { main } from './main.ts';
import type { Commands } from './main.ts';
import { recordRun } from './report/record-run.ts';

function harness(commands: Partial<Commands>) {
  const err: string[] = [];
  const full: Commands = {
    run: () => Promise.resolve(),
    restoreTest: () => Promise.resolve(),
    ...commands,
  };
  const io = { stderr: (s: string) => err.push(s), readStdin: () => Promise.resolve('AGE-SECRET-KEY-TESTONLY') };
  return { err, call: (argv: string[]) => main(argv, {}, io, full) };
}

describe('main', () => {
  it('record failure exits non-zero with named error', async () => {
    const db = await createDb({ nodeEnv: 'test' });
    await closeDb(db);
    const { err, call } = harness({
      run: async () => {
        const at = new Date();
        await recordRun(db, { serverId: 's', status: 'ok', offsite: true, items: {}, startedAt: at, finishedAt: at });
      },
    });
    expect(await call(['run'])).toBe(1);
    expect(err.join('')).toContain('BACKUP_RECORD_FAILED');
  });

  it('exits 0 when the run works', async () => {
    const { err, call } = harness({});
    expect(await call(['run'])).toBe(0);
    expect(err).toEqual([]);
  });

  it('passes the identity from stdin to restore-test', async () => {
    let got = '';
    const { call } = harness({ restoreTest: (_env, identity) => {
        got = identity;
        return Promise.resolve();
      } });
    expect(await call(['restore-test'])).toBe(0);
    expect(got).toBe('AGE-SECRET-KEY-TESTONLY');
  });

  it('names the error code of any BackupError', async () => {
    const { err, call } = harness({
      restoreTest: () => Promise.reject(new BackupError('RESTORE_DECRYPT_FAILED', 'wrong key')),
    });
    expect(await call(['restore-test'])).toBe(1);
    expect(err.join('')).toContain('RESTORE_DECRYPT_FAILED: wrong key');
  });

  it('reports unknown errors without hiding them', async () => {
    const { err, call } = harness({ run: () => Promise.reject(new Error('boom')) });
    expect(await call(['run'])).toBe(1);
    expect(err.join('')).toContain('boom');
  });

  it('exits 2 with usage on an unknown command', async () => {
    const { err, call } = harness({});
    expect(await call(['nope'])).toBe(2);
    expect(err.join('')).toContain('usage: backup run | backup restore-test');
  });
});
