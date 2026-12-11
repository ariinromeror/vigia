import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { sessions, users } from '@vigia/db';
import type { Db } from '@vigia/db';

export const IDLE_MS = 30 * 60_000;
export const MAX_MS = 12 * 3_600_000;
const USER_AGENT_MAX = 256;

export interface SessionContext {
  tokenHash: string;
  userId: string;
  username: string;
  csrfToken: string;
  expiresAt: Date;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

export async function createSession(
  db: Db,
  userId: string,
  nowMs: number,
  meta: { ip: string; userAgent: string | null },
): Promise<{ token: string; csrfToken: string; expiresAt: Date }> {
  const token = newToken();
  const csrfToken = newToken();
  const expiresAt = new Date(nowMs + MAX_MS);
  await db.insert(sessions).values({
    idHash: hashToken(token),
    userId,
    csrfToken,
    createdAt: new Date(nowMs),
    lastSeenAt: new Date(nowMs),
    expiresAt,
    ip: meta.ip,
    userAgent: meta.userAgent === null ? null : meta.userAgent.slice(0, USER_AGENT_MAX),
  });
  return { token, csrfToken, expiresAt };
}

export function isSessionAlive(
  row: { lastSeenAt: Date; expiresAt: Date },
  nowMs: number,
): boolean {
  return nowMs - row.lastSeenAt.getTime() < IDLE_MS && nowMs < row.expiresAt.getTime();
}

export async function deleteSession(db: Db, tokenHash: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.idHash, tokenHash));
}

export interface SessionRow {
  userId: string;
  username: string;
  csrfToken: string;
  lastSeenAt: Date;
  expiresAt: Date;
}

/** Read-only lookup of a session row by token hash; no expiry check, no writes. */
export async function findSessionRow(db: Db, tokenHash: string): Promise<SessionRow | null> {
  const rows = await db
    .select({
      userId: sessions.userId,
      username: users.username,
      csrfToken: sessions.csrfToken,
      lastSeenAt: sessions.lastSeenAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.idHash, tokenHash));
  return rows[0] ?? null;
}

export function toSessionContext(tokenHash: string, row: SessionRow): SessionContext {
  return {
    tokenHash,
    userId: row.userId,
    username: row.username,
    csrfToken: row.csrfToken,
    expiresAt: row.expiresAt,
  };
}

export async function touchSession(
  db: Db,
  token: string,
  nowMs: number,
): Promise<SessionContext | null> {
  const tokenHash = hashToken(token);
  const row = await findSessionRow(db, tokenHash);
  if (!row) return null;
  if (!isSessionAlive(row, nowMs)) {
    await deleteSession(db, tokenHash);
    return null;
  }
  await db.update(sessions).set({ lastSeenAt: new Date(nowMs) }).where(eq(sessions.idHash, tokenHash));
  return toSessionContext(tokenHash, row);
}
