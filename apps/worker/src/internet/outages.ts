import { and, eq, isNull } from 'drizzle-orm';
import { closeTimelinePeriod, insertTimelineEvent, internetOutages } from '@vigia/db';
import type { Db } from '@vigia/db';
import { CheckError } from '../errors.ts';

export interface OutageTracker {
  onProbe(ok: boolean): Promise<void>;
}

export interface OutageTrackerOptions {
  db: Db;
  serverId: string;
  now: () => Date;
}

/**
 * Two failed probes in a row open an outage that starts at the first failure;
 * the first good probe closes it. An outage left open by a restart is continued.
 */
export function createOutageTracker({ db, serverId, now }: OutageTrackerOptions): OutageTracker {
  let loaded = false;
  let openId: string | null = null;
  let firstFailure: Date | null = null;

  const loadOpen = async (): Promise<void> => {
    const [open] = await db
      .select({ id: internetOutages.id })
      .from(internetOutages)
      .where(and(eq(internetOutages.serverId, serverId), isNull(internetOutages.endedAt)))
      .limit(1);
    openId = open?.id ?? null;
    loaded = true;
  };

  const onProbe = async (ok: boolean): Promise<void> => {
    try {
      if (!loaded) await loadOpen();
      if (ok) {
        firstFailure = null;
        if (openId === null) return;
        const endedAt = now();
        await db.update(internetOutages).set({ endedAt }).where(eq(internetOutages.id, openId));
        await closeTimelinePeriod(db, { serverId, kind: 'internet-outage', refId: openId, endedAt });
        openId = null;
        return;
      }
      if (openId !== null) return;
      if (firstFailure === null) {
        firstFailure = now();
        return;
      }
      const [row] = await db
        .insert(internetOutages)
        .values({ serverId, startedAt: firstFailure })
        .returning();
      openId = row?.id ?? null;
      if (row) {
        await insertTimelineEvent(db, {
          serverId,
          at: firstFailure,
          kind: 'internet-outage',
          refId: row.id,
          dedupeKey: `internet-outage:${row.id}`,
        });
      }
      firstFailure = null;
    } catch (cause) {
      throw new CheckError('check_store_failed', 'outages: could not store the outage state', { cause });
    }
  };

  return { onProbe };
}
