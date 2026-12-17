import { getTableColumns, sql } from 'drizzle-orm';
import { appCards, type Db } from '@vigia/db';
import type { AppInfo } from '@vigia/shared';

export class AppCardsError extends Error {
  override name = 'AppCardsError';
  readonly code = 'APP_CARDS_WRITE_FAILED';
}

export interface AppCardSync {
  /** Upserts the cards that changed since the last successful write (all of them after a start). */
  sync(apps: readonly AppInfo[]): Promise<void>;
}

/** What a conflicting insert overwrites: every column but the key, with the new row's value. */
function overwrite() {
  const key: readonly string[] = ['serverId', 'appName'];
  return Object.fromEntries(
    Object.entries(getTableColumns(appCards))
      .filter(([property]) => !key.includes(property))
      .map(([property, column]) => [property, sql.raw(`excluded."${column.name}"`)]),
  );
}

export function createAppCardSync(db: Db, serverId: string, now: () => number): AppCardSync {
  const written = new Map<string, string>();
  return {
    async sync(apps) {
      const changed = apps
        .map((app) => ({ app, json: JSON.stringify({ card: app.card, manageable: app.manageable }) }))
        .filter(({ app, json }) => written.get(app.name) !== json);
      if (changed.length === 0) return;
      const updatedAt = new Date(now());
      const rows = changed.map(({ app: { name, manageable, card } }) => ({
        serverId,
        appName: name,
        displayName: card.name,
        aboutEs: card.aboutEs,
        aboutEn: card.aboutEn,
        kind: card.kind,
        groupName: card.group,
        repo: card.repo,
        manageable,
        updatedAt,
      }));
      try {
        await db
          .insert(appCards)
          .values(rows)
          .onConflictDoUpdate({ target: [appCards.serverId, appCards.appName], set: overwrite() });
      } catch (cause) {
        throw new AppCardsError('app cards: write failed', { cause });
      }
      for (const { app, json } of changed) written.set(app.name, json);
    },
  };
}
