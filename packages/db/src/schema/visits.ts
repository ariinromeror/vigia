import { pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';
import { servers, users } from './auth.ts';

/** One clock per person and server: when they last used the panel and the gap before this visit. */
export const lastVisits = pgTable(
  'last_visits',
  {
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
    awayFrom: timestamp('away_from', { withTimezone: true }),
    awayTo: timestamp('away_to', { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.userId] })],
);
