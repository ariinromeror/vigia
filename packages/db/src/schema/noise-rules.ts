import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { servers } from './auth.ts';

/** Rules that mute known noise. Proposed by Claude, approved by the owner with a fresh code. */
export const noiseRules = pgTable(
  'noise_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    // No CHECK on source or status: a later block can add a value without touching what v1 verifies.
    source: text('source').notNull(),
    subject: text('subject').notNull(),
    pattern: text('pattern').notNull(),
    reason: text('reason').notNull(),
    status: text('status').notNull().default('proposed'),
    proposedBy: text('proposed_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    removedAt: timestamp('removed_at', { withTimezone: true }),
    mutedCount: integer('muted_count').notNull().default(0),
    lastMutedAt: timestamp('last_muted_at', { withTimezone: true }),
  },
  (t) => [index('noise_rules_server_status_idx').on(t.serverId, t.status)],
);
