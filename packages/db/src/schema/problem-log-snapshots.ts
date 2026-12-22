import { bigserial, boolean, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { desc } from 'drizzle-orm';
import { servers } from './auth.ts';
import { problems } from './problems.ts';

/** One log line kept in a snapshot (already cleaned of secrets). */
export interface SnapshotLine {
  at: string;
  stream: string;
  text: string;
}

/** The last log lines of an app, taken 30 s after one of its problems opened. 3 per problem at most. */
export const problemLogSnapshots = pgTable(
  'problem_log_snapshots',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    problemId: uuid('problem_id')
      .notNull()
      .references(() => problems.id, { onDelete: 'cascade' }),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
    appName: text('app_name').notNull(),
    lines: jsonb('lines').$type<SnapshotLine[]>().notNull(),
    truncated: boolean('truncated').notNull().default(false),
  },
  (t) => [index('problem_log_snapshots_problem_idx').on(t.problemId, desc(t.capturedAt))],
);
