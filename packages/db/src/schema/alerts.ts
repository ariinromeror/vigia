import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { servers } from './auth.ts';

const serverIdCol = () =>
  uuid('server_id')
    .notNull()
    .references(() => servers.id, { onDelete: 'cascade' });
const tsCol = (name: string) => timestamp(name, { withTimezone: true });

/** Saved on/off and numbers per rule; a missing row means "defaults". */
export const alertRules = pgTable(
  'alert_rules',
  {
    serverId: serverIdCol(),
    ruleId: text('rule_id').notNull(),
    enabled: boolean('enabled').notNull(),
    params: jsonb('params').notNull().default({}),
    updatedAt: tsCol('updated_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.ruleId] })],
);

/** Last notice per rule and subject: this is the silence that survives restarts. */
export const alertState = pgTable(
  'alert_state',
  {
    serverId: serverIdCol(),
    ruleId: text('rule_id').notNull(),
    subjectKey: text('subject_key').notNull(),
    lastSentAt: tsCol('last_sent_at').notNull(),
    silencedCount: integer('silenced_count').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.ruleId, t.subjectKey] })],
);

/** Notices already written, waiting for the worker to push them to the phones. */
export const alertOutbox = pgTable(
  'alert_outbox',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    serverId: serverIdCol(),
    ruleId: text('rule_id').notNull(),
    createdAt: tsCol('created_at').notNull().defaultNow(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    url: text('url').notNull(),
    tag: text('tag').notNull(),
    urgency: text('urgency').notNull(),
    attempts: integer('attempts').notNull().default(0),
    nextTryAt: tsCol('next_try_at').notNull().defaultNow(),
    sentAt: tsCol('sent_at'),
    gaveUpAt: tsCol('gave_up_at'),
    lastError: text('last_error'),
  },
  (t) => [
    index('alert_outbox_pending_idx')
      .on(t.nextTryAt)
      .where(sql`${t.sentAt} is null and ${t.gaveUpAt} is null`),
  ],
);

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: serverIdCol(),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  label: text('label').notNull(),
  lang: text('lang').notNull(),
  createdAt: tsCol('created_at').notNull().defaultNow(),
  lastOkAt: tsCol('last_ok_at'),
  lastError: text('last_error'),
});

export const maintenanceWindows = pgTable('maintenance_windows', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: serverIdCol(),
  scope: text('scope').notNull(),
  startsAt: tsCol('starts_at').notNull(),
  endsAt: tsCol('ends_at').notNull(),
  endedAt: tsCol('ended_at'),
});

/** Small key/value settings per server (notify switch, heartbeat result, ...). */
export const appSettings = pgTable(
  'app_settings',
  {
    serverId: serverIdCol(),
    key: text('key').notNull(),
    value: jsonb('value').notNull(),
    updatedAt: tsCol('updated_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.key] })],
);
