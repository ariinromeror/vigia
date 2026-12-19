import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { sessions, users } from '@vigia/db';
import type { Db } from '@vigia/db';
import { expiryFrom, isSessionAlive, sessionKind } from './session-lifetime.ts';
import type { SessionKind } from './session-lifetime.ts';

const USER_AGENT_MAX = 256;

export interface SessionContext {
  tokenHash: string;
  userId: string;
  username: string;
  csrfToken: string;
  expiresAt: Date;
  kind: SessionKind;
  passkeyId: string | null;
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
  meta: { ip: string; userAgent: string | null; passkeyId?: string },
): Promise<{ token: string; csrfToken: string; expiresAt: Date }> {
  const token = newToken();
  const csrfToken = newToken();
  const kind: SessionKind = meta.passkeyId ? 'passkey' : 'password';
  const expiresAt = expiryFrom(kind, nowMs);
  await db.insert(sessions).values({
    idHash: hashToken(token),
    userId,
    csrfToken,
    createdAt: new Date(nowMs),
    lastSeenAt: new Date(nowMs),
    expiresAt,
    ip: meta.ip,
    userAgent: meta.userAgent === null ? null : meta.userAgent.slice(0, USER_AGENT_MAX),
    kind,
    passkeyId: meta.passkeyId ?? null,
  });
  return { token, csrfToken, expiresAt };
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
  kind: SessionKind;
  passkeyId: string | null;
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
      kind: sessions.kind,
      passkeyId: sessions.passkeyId,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.idHash, tokenHash));
  const row = rows[0];
  return row ? { ...row, kind: sessionKind(row) } : null;
}

export function toSessionContext(tokenHash: string, row: SessionRow): SessionContext {
  return {
    tokenHash,
    userId: row.userId,
    username: row.username,
    csrfToken: row.csrfToken,
    expiresAt: row.expiresAt,
    kind: row.kind,
    passkeyId: row.passkeyId,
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
  // A passkey session lives 90 days from its last use; a password one keeps its 12 hour cap.
  const seen =
    row.kind === 'passkey'
      ? { lastSeenAt: new Date(nowMs), expiresAt: expiryFrom('passkey', nowMs) }
      : { lastSeenAt: new Date(nowMs) };
  await db.update(sessions).set(seen).where(eq(sessions.idHash, tokenHash));
  return toSessionContext(tokenHash, { ...row, ...seen });
}
