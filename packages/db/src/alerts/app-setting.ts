import { and, eq } from 'drizzle-orm';
import type { Db } from '../client.ts';
import { appSettings } from '../schema/alerts.ts';

/** One saved setting of the server; undefined when the key was never written. */
export async function getSetting(db: Db, serverId: string, key: string): Promise<unknown> {
  const [row] = await db
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(and(eq(appSettings.serverId, serverId), eq(appSettings.key, key)));
  return row?.value;
}

/** Saves (or overwrites) one setting of the server. */
export async function setSetting(db: Db, serverId: string, key: string, value: unknown, now: Date): Promise<void> {
  const values = { value, updatedAt: now };
  await db
    .insert(appSettings)
    .values({ serverId, key, ...values })
    .onConflictDoUpdate({ target: [appSettings.serverId, appSettings.key], set: values });
}

/** Removes one setting; true when it existed. */
export async function deleteSetting(db: Db, serverId: string, key: string): Promise<boolean> {
  const rows = await db
    .delete(appSettings)
    .where(and(eq(appSettings.serverId, serverId), eq(appSettings.key, key)))
    .returning();
  return rows.length > 0;
}
