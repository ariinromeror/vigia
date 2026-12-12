import { timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { TimelineEvent, TimelineQuery } from '@vigia/shared';
import { and, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { escapeLike } from '../search/escape-like.ts';

export const DEFAULT_RANGE_MS = 7 * 24 * 3600 * 1000;

type Row = typeof timelineEvents.$inferSelect;

function toEvent(row: Row): TimelineEvent {
  return {
    id: row.id,
    at: row.at.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
    kind: row.kind as TimelineEvent['kind'],
    subject: row.subject,
    app: row.appName,
    problemId: row.problemId,
    data: row.data as TimelineEvent['data'],
  };
}

/** Events (and periods that overlap the range), newest first; fetches one extra row to flag truncation. */
export async function listTimeline(
  db: Db,
  serverId: string,
  query: TimelineQuery,
  now: number,
): Promise<{ events: TimelineEvent[]; truncated: boolean }> {
  const to = query.to ? new Date(query.to) : new Date(query.from ? Math.max(now, Date.parse(query.from)) : now);
  const from = query.from ? new Date(query.from) : new Date(to.getTime() - DEFAULT_RANGE_MS);
  const text = query.q ? `%${escapeLike(query.q)}%` : null;
  const rows = await db
    .select()
    .from(timelineEvents)
    .where(
      and(
        eq(timelineEvents.serverId, serverId),
        lte(timelineEvents.at, to),
        gte(sql`coalesce(${timelineEvents.endedAt}, ${timelineEvents.at})`, from),
        query.kind?.length ? inArray(timelineEvents.kind, query.kind) : undefined,
        query.app ? or(eq(timelineEvents.appName, query.app), eq(timelineEvents.subject, query.app)) : undefined,
        text ? ilike(timelineEvents.subject, text) : undefined,
      ),
    )
    .orderBy(desc(timelineEvents.at), desc(timelineEvents.id))
    .limit(query.limit + 1);
  return { events: rows.slice(0, query.limit).map(toEvent), truncated: rows.length > query.limit };
}
