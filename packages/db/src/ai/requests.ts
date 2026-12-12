import { and, eq } from 'drizzle-orm';
import type { Db } from '../client.ts';
import { appSettings } from '../schema/alerts.ts';

export interface ExplainRequest {
  fingerprint: string;
  lang: string;
}

const KEY = 'ai.explain-requests';

function parse(value: unknown): ExplainRequest[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is ExplainRequest =>
      typeof v === 'object' &&
      v !== null &&
      typeof (v as ExplainRequest).fingerprint === 'string' &&
      typeof (v as ExplainRequest).lang === 'string',
  );
}

/** The API asks for an explanation in another language; the worker takes it on its next sweep. */
export async function addExplainRequest(
  db: Db,
  serverId: string,
  request: ExplainRequest,
  now: Date,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(and(eq(appSettings.serverId, serverId), eq(appSettings.key, KEY)))
      .for('update');
    const list = parse(row?.value);
    if (list.some((r) => r.fingerprint === request.fingerprint && r.lang === request.lang)) return;
    const value = [...list, request];
    await tx
      .insert(appSettings)
      .values({ serverId, key: KEY, value, updatedAt: now })
      .onConflictDoUpdate({
        target: [appSettings.serverId, appSettings.key],
        set: { value, updatedAt: now },
      });
  });
}

/** Returns the waiting requests and empties the list in one step. */
export async function takeExplainRequests(
  db: Db,
  serverId: string,
  now: Date,
): Promise<ExplainRequest[]> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(and(eq(appSettings.serverId, serverId), eq(appSettings.key, KEY)))
      .for('update');
    const list = parse(row?.value);
    if (list.length > 0) {
      await tx
        .update(appSettings)
        .set({ value: [], updatedAt: now })
        .where(and(eq(appSettings.serverId, serverId), eq(appSettings.key, KEY)));
    }
    return list;
  });
}
