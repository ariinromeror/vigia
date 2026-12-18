import { appCards } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, eq } from 'drizzle-orm';

/** Names of the containers whose card says `test`. On a DB error: an empty set (everything counts). */
export async function testAppNames(db: Db, serverId: string): Promise<Set<string>> {
  try {
    const rows = await db
      .select({ name: appCards.appName })
      .from(appCards)
      .where(and(eq(appCards.serverId, serverId), eq(appCards.kind, 'test')));
    return new Set(rows.map((r) => r.name));
  } catch (error) {
    console.error(`worker: TEST_APPS_READ_FAILED (${error instanceof Error ? error.name : 'error'})`);
    return new Set();
  }
}
