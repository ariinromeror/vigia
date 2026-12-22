import { bigserial, check, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { desc, sql } from 'drizzle-orm';
import { servers } from './auth.ts';
import { problems } from './problems.ts';

const serverIdCol = () =>
  uuid('server_id')
    .notNull()
    .references(() => servers.id, { onDelete: 'cascade' });

/** One attempt to fix a problem. Only one is active per problem; a failed one is never reopened. */
export const repairs = pgTable(
  'repairs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serverId: serverIdCol(),
    problemId: uuid('problem_id')
      .notNull()
      .references(() => problems.id, { onDelete: 'cascade' }),
    state: text('state').notNull(),
    origin: text('origin').notNull(),
    problemOpenedAt: timestamp('problem_opened_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    appliedAt: timestamp('applied_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    summary: text('summary'),
    failReason: text('fail_reason'),
  },
  (t) => [
    check(
      'repairs_state_ck',
      sql`${t.state} in ('to-repair', 'in-progress', 'waiting', 'watching', 'repaired', 'failed')`,
    ),
    check('repairs_origin_ck', sql`${t.origin} in ('panel', 'repairer')`),
    check('repairs_summary_ck', sql`char_length(${t.summary}) <= 2000`),
    uniqueIndex('repairs_one_active_uq')
      .on(t.problemId)
      .where(sql`${t.state} in ('to-repair', 'in-progress', 'waiting', 'watching')`),
    index('repairs_server_state_idx').on(t.serverId, t.state, desc(t.updatedAt)),
  ],
);

/** What Claude or the owner wrote while working on a repair. */
export const repairNotes = pgTable(
  'repair_notes',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    serverId: serverIdCol(),
    repairId: uuid('repair_id')
      .notNull()
      .references(() => repairs.id, { onDelete: 'cascade' }),
    at: timestamp('at', { withTimezone: true }).notNull(),
    author: text('author').notNull(),
    body: text('body').notNull(),
  },
  (t) => [
    check('repair_notes_body_ck', sql`char_length(${t.body}) <= 4000`),
    index('repair_notes_repair_at_idx').on(t.repairId, t.at),
  ],
);
