import type { Db } from '@vigia/db';
import { sql } from 'drizzle-orm';

export interface VisitGap {
  from: Date;
  to: Date;
}

interface GapRow extends Record<string, unknown> {
  away_from: Date | string | null;
  away_to: Date | string | null;
}

/**
 * Notes activity now and returns the gap before the current visit, or null if there is none.
 * One statement decides and saves: an hour or more since the last activity opens a new visit
 * and the gap runs from that last activity to now. A late clock never moves the visit back.
 */
export async function recordVisit(
  db: Db,
  who: { serverId: string; userId: string },
  nowMs: number,
): Promise<VisitGap | null> {
  const now = new Date(nowMs).toISOString();
  const result = await db.execute<GapRow>(sql`
    INSERT INTO last_visits AS v (server_id, user_id, last_seen_at)
    VALUES (${who.serverId}, ${who.userId}, ${now}::timestamptz)
    ON CONFLICT (server_id, user_id) DO UPDATE SET
      away_from = CASE WHEN excluded.last_seen_at - v.last_seen_at >= interval '1 hour'
        THEN v.last_seen_at ELSE v.away_from END,
      away_to = CASE WHEN excluded.last_seen_at - v.last_seen_at >= interval '1 hour'
        THEN excluded.last_seen_at ELSE v.away_to END,
      last_seen_at = greatest(v.last_seen_at, excluded.last_seen_at)
    RETURNING away_from, away_to
  `);
  const row = result.rows[0];
  if (!row?.away_from || !row.away_to) return null;
  return { from: new Date(row.away_from), to: new Date(row.away_to) };
}
