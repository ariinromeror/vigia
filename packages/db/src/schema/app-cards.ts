import { APP_KINDS } from '@vigia/shared';
import { boolean, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { servers } from './auth.ts';

/** The card of each app, as its labels said the last time it changed. One row per server and app. */
export const appCards = pgTable(
  'app_cards',
  {
    serverId: uuid('server_id')
      .notNull()
      .references(() => servers.id, { onDelete: 'cascade' }),
    appName: text('app_name').notNull(),
    displayName: text('display_name'),
    aboutEs: text('about_es'),
    aboutEn: text('about_en'),
    // No CHECK: a later block can add a kind without touching what v1 verifies.
    kind: text('kind', { enum: APP_KINDS }).notNull().default('real'),
    groupName: text('group_name'),
    repo: text('repo'),
    manageable: boolean('manageable').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.appName] })],
);
