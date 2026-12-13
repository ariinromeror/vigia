import { describe, expect, it } from 'vitest';
import { dumpPostgres } from './postgres-dump.ts';
import { fakeRun } from '../test-support/fakes.ts';

describe('dumpPostgres', () => {
  it('runs pg_dump in custom format into the given file', async () => {
    const { run, calls } = fakeRun();
    await dumpPostgres(run, 'postgres://u:p@db/vigia', '/w/vigia.dump');
    expect(calls[0]?.cmd).toBe('pg_dump');
    expect(calls[0]?.args).toEqual(['-Fc', '-f', '/w/vigia.dump', '--dbname=postgres://u:p@db/vigia']);
  });

  it('fails with BACKUP_DUMP_FAILED when pg_dump exits non-zero', async () => {
    const { run } = fakeRun(() => ({ code: 1, stderr: 'connection refused' }));
    await expect(dumpPostgres(run, 'postgres://x', '/w/a')).rejects.toMatchObject({
      code: 'BACKUP_DUMP_FAILED',
      message: expect.stringContaining('connection refused') as string,
    });
  });
});
