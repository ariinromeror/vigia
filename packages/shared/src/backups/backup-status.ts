import { z } from 'zod';

export const BackupStatus = z.enum(['ok', 'local_only', 'failed']);
export type BackupStatus = z.infer<typeof BackupStatus>;

export const BackupRunSchema = z.object({
  id: z.string(),
  status: BackupStatus,
  sizeBytes: z.number().int().nonnegative().nullable(),
  offsite: z.boolean(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  items: z.record(z.string(), z.unknown()),
  startedAt: z.iso.datetime(),
  finishedAt: z.iso.datetime(),
});
export type BackupRun = z.infer<typeof BackupRunSchema>;

export const RestoreTestSchema = z.object({
  id: z.string(),
  at: z.iso.datetime(),
  backupRunId: z.string().nullable(),
  status: z.enum(['ok', 'failed']),
  checks: z.record(z.string(), z.unknown()),
});
export type RestoreTest = z.infer<typeof RestoreTestSchema>;

/** What GET /api/backups answers: the latest state plus the last 30 runs. */
export const BackupsOverviewSchema = z.object({
  lastRun: BackupRunSchema.nullable(),
  lastOkRun: BackupRunSchema.nullable(),
  nextRunAt: z.iso.datetime(),
  lastRestore: RestoreTestSchema.nullable(),
  history: z.array(BackupRunSchema).max(30),
});
export type BackupsOverview = z.infer<typeof BackupsOverviewSchema>;
