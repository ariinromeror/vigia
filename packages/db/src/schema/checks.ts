import { boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { servers } from './auth.ts';

const serverIdCol = () =>
  uuid('server_id')
    .notNull()
    .references(() => servers.id, { onDelete: 'cascade' });

/** A URL the panel probes on a schedule; kind is 'container' or 'render'. */
export const webChecks = pgTable('web_checks', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: serverIdCol(),
  name: text('name').notNull(),
  url: text('url').notNull(),
  kind: text('kind').notNull(),
  appName: text('app_name'),
  intervalS: integer('interval_s').notNull(),
  timeoutS: integer('timeout_s').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** One probe outcome; status is 'up', 'asleep' or 'down'. */
export const checkResults = pgTable(
  'check_results',
  {
    checkId: uuid('check_id')
      .notNull()
      .references(() => webChecks.id, { onDelete: 'cascade' }),
    at: timestamp('at', { withTimezone: true }).notNull(),
    status: text('status').notNull(),
    httpCode: integer('http_code'),
    durationMs: integer('duration_ms'),
    errorCode: text('error_code'),
  },
  (t) => [index('check_results_check_id_at_idx').on(t.checkId, t.at)],
);

/** Periods without internet seen by the server; endedAt is null while it lasts. */
export const internetOutages = pgTable('internet_outages', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: serverIdCol(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
});
