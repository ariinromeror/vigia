import { and, desc, eq } from 'drizzle-orm';
import { appSettings, hostMetricMinutes } from '@vigia/db';
import type { Db } from '@vigia/db';

const STALE_MS = 3 * 60_000;
const PING_TIMEOUT_MS = 10_000;

export interface HeartbeatDeps {
  db: Db;
  serverId: string;
  url: string | null;
  fetch: typeof fetch;
  now: () => Date;
}
export type HeartbeatResult = 'ok' | 'stale' | 'failed' | 'off';
interface Saved {
  lastOkAt: string | null;
  lastError: string | null;
}

async function save(deps: HeartbeatDeps, update: (prev: Saved) => Saved): Promise<void> {
  const where = and(eq(appSettings.serverId, deps.serverId), eq(appSettings.key, 'heartbeat'));
  const [row] = await deps.db.select().from(appSettings).where(where);
  const prev = (row?.value as Saved | undefined) ?? { lastOkAt: null, lastError: null };
  const value = update(prev);
  await deps.db
    .insert(appSettings)
    .values({ serverId: deps.serverId, key: 'heartbeat', value, updatedAt: deps.now() })
    .onConflictDoUpdate({ target: [appSettings.serverId, appSettings.key], set: { value, updatedAt: deps.now() } });
}

/** Pings the outside monitor, but only while fresh readings prove the whole chain works. */
export async function heartbeatOnce(deps: HeartbeatDeps): Promise<HeartbeatResult> {
  if (!deps.url) return 'off';
  const [latest] = await deps.db
    .select({ minute: hostMetricMinutes.minute })
    .from(hostMetricMinutes)
    .where(eq(hostMetricMinutes.serverId, deps.serverId))
    .orderBy(desc(hostMetricMinutes.minute))
    .limit(1);
  if (!latest || deps.now().getTime() - latest.minute.getTime() > STALE_MS) return 'stale';
  let error: string | null = null;
  try {
    const res = await deps.fetch(deps.url, { signal: AbortSignal.timeout(PING_TIMEOUT_MS) });
    if (!res.ok) error = `status ${String(res.status)}`;
  } catch (e) {
    error = e instanceof Error ? e.name : 'error';
  }
  if (error === null) {
    await save(deps, () => ({ lastOkAt: deps.now().toISOString(), lastError: null }));
    return 'ok';
  }
  console.error(`worker: HEARTBEAT_FAILED (${error})`);
  await save(deps, (prev) => ({ lastOkAt: prev.lastOkAt, lastError: error }));
  return 'failed';
}
