import { date, integer, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { servers } from './auth.ts';

const serverIdCol = () =>
  uuid('server_id')
    .notNull()
    .references(() => servers.id, { onDelete: 'cascade' });

/** One AI provider key per server; the key is stored encrypted, only the last 4 chars are readable. */
export const aiConnections = pgTable(
  'ai_connections',
  {
    serverId: serverIdCol(),
    provider: text('provider').notNull(),
    keyCipher: text('key_cipher').notNull(),
    last4: text('last4').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.provider] })],
);

/** Cached explanation of a problem; one per server, fingerprint and language. */
export const problemExplanations = pgTable(
  'problem_explanations',
  {
    serverId: serverIdCol(),
    fingerprint: text('fingerprint').notNull(),
    lang: text('lang').notNull(),
    simple: text('simple').notNull(),
    technical: text('technical').notNull(),
    confidence: text('confidence').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.fingerprint, t.lang] })],
);

/** AI calls, tokens and cost per day and provider (feeds quotas and the spend cap). */
export const aiUsage = pgTable(
  'ai_usage',
  {
    serverId: serverIdCol(),
    day: date('day', { mode: 'string' }).notNull(),
    provider: text('provider').notNull(),
    calls: integer('calls').notNull().default(0),
    tokensIn: integer('tokens_in').notNull().default(0),
    tokensOut: integer('tokens_out').notNull().default(0),
    costCents: integer('cost_cents').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.day, t.provider] })],
);
