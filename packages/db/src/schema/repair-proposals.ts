import { check, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { servers } from './auth.ts';
import { repairs } from './repairs.ts';

/** What Claude asks to do to the server. Nothing runs until the owner approves with a fresh code. */
export const repairProposals = pgTable(
  'repair_proposals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    repairId: uuid('repair_id')
      .notNull()
      .references(() => repairs.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    app: text('app'),
    reason: text('reason').notNull(),
    /** State of the app when it was proposed; if it changed by the time of approval, the proposal is stale. */
    appState: text('app_state'),
    preview: jsonb('preview').$type<{ bytes: number; images: number }>(),
    status: text('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decidedBy: text('decided_by'),
    resultReason: text('result_reason'),
  },
  (t) => [
    check('repair_proposals_kind_ck', sql`${t.kind} in ('restart', 'stop', 'start', 'backup', 'free-space')`),
    check(
      'repair_proposals_status_ck',
      sql`${t.status} in ('waiting', 'running', 'done', 'failed', 'rejected', 'expired', 'stale')`,
    ),
    check('repair_proposals_reason_ck', sql`char_length(${t.reason}) <= 1000`),
    uniqueIndex('repair_proposals_one_waiting_uq')
      .on(t.repairId)
      .where(sql`${t.status} = 'waiting'`),
    index('repair_proposals_server_status_idx').on(t.serverId, t.status, t.createdAt),
  ],
);
