import { bigint, boolean, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { desc } from 'drizzle-orm';
import { servers } from './auth.ts';

/** One nightly backup attempt. status: 'ok' | 'local_only' | 'failed'. */
export const backupRuns = pgTable(
  'backup_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    status: text('status').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }),
    offsite: boolean('offsite').notNull().default(false),
    errorCode: text('error_code'),
    errorMessage: text('error_message'),
    items: jsonb('items').notNull().default({}),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('backup_runs_server_started_idx').on(t.serverId, desc(t.startedAt))],
);

/** One proof that a backup can be restored. status: 'ok' | 'failed'. */
export const restoreTests = pgTable(
  'restore_tests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    at: timestamp('at', { withTimezone: true }).notNull(),
    backupRunId: uuid('backup_run_id').references(() => backupRuns.id, { onDelete: 'set null' }),
    status: text('status').notNull(),
    checks: jsonb('checks').notNull().default({}),
  },
  (t) => [index('restore_tests_server_at_idx').on(t.serverId, desc(t.at))],
);

export type BackupRunRow = typeof backupRuns.$inferSelect;
export type RestoreTestRow = typeof restoreTests.$inferSelect;
