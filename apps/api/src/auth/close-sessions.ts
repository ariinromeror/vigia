import { and, eq, ne } from 'drizzle-orm';
import { sessions } from '@vigia/db';
import type { Db } from '@vigia/db';
import { isSessionAlive, sessionKind } from './session-lifetime.ts';

/** Deletes every session of the user but this one. Returns how many were still alive. */
export async function closeOtherSessions(db: Db, userId: string, keepTokenHash: string, nowMs: number): Promise<number> {
  const others = and(eq(sessions.userId, userId), ne(sessions.idHash, keepTokenHash));
  const rows = await db.delete(sessions).where(others).returning();
  return rows.filter((row) => isSessionAlive({ ...row, kind: sessionKind(row) }, nowMs)).length;
}
