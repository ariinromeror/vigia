import type { Db } from '@vigia/db';
import { hashToken, newToken } from '../auth/sessions.ts';
import { safeEqual } from '../security/csrf.ts';
import { SESSION_TTL_MS, readSetupState, saveSetupState } from './setup-store.ts';

export const SETUP_COOKIE = 'vigia_setup';

export const SETUP_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/api/setup',
  maxAge: SESSION_TTL_MS / 1000,
} as const;

/** Opens the wizard session and drops any earlier one. Only the token hash is stored. */
export async function createSetupSession(db: Db, serverId: string, nowMs: number): Promise<string> {
  const token = newToken();
  await saveSetupState(db, serverId, {
    sessionHash: hashToken(token),
    sessionExpiresAt: new Date(nowMs + SESSION_TTL_MS),
  });
  return token;
}

export async function isValidSetupSession(
  db: Db,
  serverId: string,
  token: string | undefined,
  nowMs: number,
): Promise<boolean> {
  if (!token) return false;
  const row = await readSetupState(db, serverId);
  if (!row?.sessionHash || !row.sessionExpiresAt) return false;
  return row.sessionExpiresAt.getTime() > nowMs && safeEqual(row.sessionHash, hashToken(token));
}

export async function clearSetupSession(db: Db, serverId: string): Promise<void> {
  await saveSetupState(db, serverId, { sessionHash: null, sessionExpiresAt: null });
}
