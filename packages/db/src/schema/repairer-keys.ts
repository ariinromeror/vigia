import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { servers, users } from './auth.ts';

/** The key Claude uses on the repairer door. Only its hash is stored, never the key. One active at a time. */
export const repairerKeys = pgTable(
  'repairer_keys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    /** sha256 hex of the key (64 characters). */
    keyHash: text('key_hash').notNull().unique(),
    /** First 8 characters of the key, to recognise it (`vgr_AbCd`). */
    prefix: text('prefix').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('repairer_keys_one_active_uq')
      .on(t.serverId)
      .where(sql`${t.revokedAt} is null`),
    index('repairer_keys_server_idx').on(t.serverId, t.createdAt),
  ],
);
