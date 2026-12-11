import { servers } from '@vigia/db';
import type { Db } from '@vigia/db';

export const DEFAULT_SERVER_NAME = 'homelab';

/** Returns the id of the server with this name, creating the row when it is missing. */
export async function ensureServer(db: Db, name: string): Promise<string> {
  const [row] = await db
    .insert(servers)
    .values({ name })
    .onConflictDoUpdate({ target: servers.name, set: { name } })
    .returning();
  if (!row) throw new Error(`ensureServer: no row returned for "${name}"`);
  return row.id;
}
