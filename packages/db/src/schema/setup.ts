import { integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { servers } from './auth.ts';

/** The user kept aside until the first-time wizard confirms the authenticator code. */
export interface PendingUser {
  username: string;
  passwordHash: string;
  totpSecretEnc: string;
  /** Wrong authenticator codes so far; the wizard drops the user after 5. */
  totpTries?: number;
}

/** First-time wizard state, one row per server. Only hashes of the code and of the session are kept. */
export const setupState = pgTable('setup_state', {
  serverId: uuid('server_id')
    .primaryKey()
    .references(() => servers.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash'),
  codeExpiresAt: timestamp('code_expires_at', { withTimezone: true }),
  failedTries: integer('failed_tries').notNull().default(0),
  sessionHash: text('session_hash'),
  sessionExpiresAt: timestamp('session_expires_at', { withTimezone: true }),
  pendingUser: jsonb('pending_user').$type<PendingUser>(),
  userCreatedAt: timestamp('user_created_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export type SetupStateRow = typeof setupState.$inferSelect;
