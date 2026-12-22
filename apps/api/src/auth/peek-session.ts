import type { Db } from '@vigia/db';
import { isSessionAlive } from './session-lifetime.ts';
import { findSessionRow, hashToken, toSessionContext } from './sessions.ts';
import type { SessionContext } from './sessions.ts';

/**
 * Validates a session token like touchSession, but only reads: it does not
 * refresh lastSeenAt and does not delete an expired row. Used by live
 * connections and background reloads, which must not keep a session alive.
 */
export async function peekSession(
  db: Db,
  token: string,
  nowMs: number,
): Promise<SessionContext | null> {
  const tokenHash = hashToken(token);
  const row = await findSessionRow(db, tokenHash);
  if (!row || !isSessionAlive(row, nowMs)) return null;
  return toSessionContext(tokenHash, row);
}
