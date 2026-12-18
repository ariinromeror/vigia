import { bigserial, boolean, index, integer, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { desc } from 'drizzle-orm';
import { servers } from './auth.ts';
import { noiseRules } from './noise-rules.ts';

const serverIdCol = () =>
  uuid('server_id')
    .notNull()
    .references(() => servers.id, { onDelete: 'cascade' });

/** A group of similar errors; status is 'open', 'resolved' or 'ignored'. */
export const problems = pgTable(
  'problems',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serverId: serverIdCol(),
    fingerprint: text('fingerprint').notNull(),
    source: text('source').notNull(),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    subject: text('subject'),
    sample: text('sample').notNull(),
    apps: text('apps').array().notNull().default([]),
    status: text('status').notNull().default('open'),
    count: integer('count').notNull(),
    firstSeen: timestamp('first_seen', { withTimezone: true }).notNull(),
    lastSeen: timestamp('last_seen', { withTimezone: true }).notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    reopenedAt: timestamp('reopened_at', { withTimezone: true }),
    reopenCount: integer('reopen_count').notNull().default(0),
    isTest: boolean('is_test').notNull().default(false),
    startupOnly: boolean('startup_only').notNull().default(false),
    /** The noise rule that mutes this problem; deleting the rule frees the problem. */
    mutedBy: uuid('muted_by').references(() => noiseRules.id, { onDelete: 'set null' }),
  },
  (t) => [
    unique('problems_server_fingerprint_uq').on(t.serverId, t.fingerprint),
    index('problems_server_status_last_seen_idx').on(t.serverId, t.status, desc(t.lastSeen)),
  ],
);

/** One raw error event; eventKey makes replays harmless. */
export const errorEvents = pgTable(
  'error_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    serverId: serverIdCol(),
    problemId: uuid('problem_id')
      .notNull()
      .references(() => problems.id, { onDelete: 'cascade' }),
    eventKey: text('event_key').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull(),
    source: text('source').notNull(),
    kind: text('kind').notNull(),
    appName: text('app_name'),
    unit: text('unit'),
    message: text('message').notNull(),
  },
  (t) => [
    unique('error_events_server_event_key_uq').on(t.serverId, t.eventKey),
    index('error_events_problem_at_idx').on(t.problemId, desc(t.at)),
    index('error_events_at_idx').on(t.at),
  ],
);

/** The user's free-text note on a problem. */
export const problemNotes = pgTable('problem_notes', {
  problemId: uuid('problem_id')
    .primaryKey()
    .references(() => problems.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
