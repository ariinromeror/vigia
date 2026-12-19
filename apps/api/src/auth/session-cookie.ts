import type { SessionInfo } from '@vigia/shared';
import { PASSKEY_IDLE_MS } from './session-lifetime.ts';
import type { SessionKind } from './session-lifetime.ts';
import type { SessionContext } from './sessions.ts';

export const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' } as const;

/** A password cookie dies with the browser; a passkey cookie lasts 90 days or the iPhone would drop it. */
export function sessionCookieOptions(kind: SessionKind) {
  return kind === 'passkey'
    ? { ...COOKIE_OPTIONS, maxAge: Math.floor(PASSKEY_IDLE_MS / 1000) }
    : COOKIE_OPTIONS;
}

export function toInfo(s: Pick<SessionContext, 'username' | 'csrfToken' | 'expiresAt'>): SessionInfo {
  return { username: s.username, csrfToken: s.csrfToken, expiresAt: s.expiresAt.toISOString() };
}
