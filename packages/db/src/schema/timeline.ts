import { index, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { desc, sql } from 'drizzle-orm';
import { servers } from './auth.ts';
import { problems } from './problems.ts';

/** Something that happened on a server; endedAt is null while a period lasts. */
export const timelineEvents = pgTable(
  'timeline_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    at: timestamp('at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    kind: text('kind').notNull(),
    subject: text('subject'),
    appName: text('app_name'),
    problemId: uuid('problem_id').references(() => problems.id, { onDelete: 'set null' }),
    refId: text('ref_id'),
    data: jsonb('data').notNull().default({}),
    dedupeKey: text('dedupe_key'),
  },
  (t) => [
    unique('timeline_events_server_dedupe_uq').on(t.serverId, t.dedupeKey),
    index('timeline_events_server_at_idx').on(t.serverId, desc(t.at)),
    index('timeline_events_open_period_idx')
      .on(t.serverId, t.kind, t.refId)
      .where(sql`${t.endedAt} is null`),
  ],
);

export type NewTimelineEvent = typeof timelineEvents.$inferInsert;
