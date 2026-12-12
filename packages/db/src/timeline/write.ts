import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../client.ts';
import { timelineEvents } from '../schema/timeline.ts';
import type { NewTimelineEvent } from '../schema/timeline.ts';

/** Inserts a timeline event; a repeated (server_id, dedupe_key) is silently ignored. */
export async function insertTimelineEvent(db: Db, e: NewTimelineEvent): Promise<void> {
  await db.insert(timelineEvents).values(e).onConflictDoNothing();
}

export interface ClosePeriod {
  serverId: string;
  kind: string;
  refId: string;
  endedAt: Date;
}

/** Sets ended_at on the open period with this kind and ref_id; does nothing if none is open. */
export async function closeTimelinePeriod(db: Db, p: ClosePeriod): Promise<void> {
  await db
    .update(timelineEvents)
    .set({ endedAt: p.endedAt })
    .where(
      and(
        eq(timelineEvents.serverId, p.serverId),
        eq(timelineEvents.kind, p.kind),
        eq(timelineEvents.refId, p.refId),
        isNull(timelineEvents.endedAt),
      ),
    );
}
