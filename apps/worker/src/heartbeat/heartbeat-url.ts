import { getSetting } from '@vigia/db';
import type { Db } from '@vigia/db';
import { decrypt } from '@vigia/shared/crypto';

export const HEARTBEAT_URL_KEY = 'heartbeat-url';

/**
 * Address of the outside watcher: the one saved from the web (encrypted) wins over the env one.
 * A bad cipher or a missing master key falls back to env; only the error name is logged, never the URL.
 */
export async function resolveHeartbeatUrl(
  db: Db,
  serverId: string,
  masterKey: Buffer | undefined,
  envUrl: string | null,
  log: (message: string) => void = console.warn,
): Promise<string | null> {
  const stored = await getSetting(db, serverId, HEARTBEAT_URL_KEY);
  if (typeof stored !== 'string' || masterKey === undefined) return envUrl;
  try {
    return decrypt(stored, masterKey);
  } catch (err) {
    log(`heartbeat: saved url could not be read (${err instanceof Error ? err.name : 'UnknownError'})`);
    return envUrl;
  }
}
