import { pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { servers } from './auth.ts';

/** Browsers that have logged in to the panel. The cookie itself is never stored, only its hash. */
export const panelDevices = pgTable(
  'panel_devices',
  {
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    /** sha256 of the device cookie. */
    keyHash: text('key_hash').notNull(),
    label: text('label').notNull(),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.keyHash] })],
);
