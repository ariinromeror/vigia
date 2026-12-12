import { bigserial, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { desc } from 'drizzle-orm';
import { servers } from './auth.ts';

/** Append-only record of who did what; a trigger blocks UPDATE, DELETE and TRUNCATE. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
    actor: text('actor').notNull(),
    event: text('event').notNull(),
    kind: text('kind').notNull(),
    target: text('target'),
    detail: jsonb('detail').notNull().default({}),
    device: text('device'),
    result: text('result').notNull(),
  },
  (t) => [
    index('audit_log_server_at_idx').on(t.serverId, desc(t.at)),
    index('audit_log_server_kind_at_idx').on(t.serverId, t.kind, desc(t.at)),
  ],
);

export type NewAuditRow = typeof auditLog.$inferInsert;
