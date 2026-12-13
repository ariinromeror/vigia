import { describe, expect, it } from 'vitest';
import { BackupRunSchema, BackupsOverviewSchema, RestoreTestSchema } from './backup-status.ts';

const run = {
  id: 'r1',
  status: 'ok',
  sizeBytes: 1234,
  offsite: true,
  errorCode: null,
  errorMessage: null,
  items: { postgres: 10 },
  startedAt: '2026-12-13T04:00:00.000Z',
  finishedAt: '2026-12-13T04:03:00.000Z',
};

describe('backup status schemas', () => {
  it('accepts a good run and rejects an unknown status', () => {
    expect(BackupRunSchema.safeParse(run).success).toBe(true);
    expect(BackupRunSchema.safeParse({ ...run, status: 'weird' }).success).toBe(false);
  });

  it('accepts a failed run with a null size', () => {
    const failed = { ...run, status: 'failed', sizeBytes: null, offsite: false, errorCode: 'BACKUP_DUMP_FAILED' };
    expect(BackupRunSchema.safeParse(failed).success).toBe(true);
  });

  it('accepts a restore test and rejects a bad date', () => {
    const test = { id: 't1', at: '2026-12-13T05:00:00.000Z', backupRunId: 'r1', status: 'ok', checks: { problems: 3 } };
    expect(RestoreTestSchema.safeParse(test).success).toBe(true);
    expect(RestoreTestSchema.safeParse({ ...test, at: 'yesterday' }).success).toBe(false);
  });

  it('overview allows empty state and caps history at 30', () => {
    const empty = { lastRun: null, lastOkRun: null, nextRunAt: '2026-12-14T04:00:00.000Z', lastRestore: null, history: [] };
    expect(BackupsOverviewSchema.safeParse(empty).success).toBe(true);
    const many = { ...empty, history: Array.from({ length: 31 }, () => run) };
    expect(BackupsOverviewSchema.safeParse(many).success).toBe(false);
  });
});
