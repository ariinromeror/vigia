export const IDLE_MS = 30 * 60_000;
export const MAX_MS = 12 * 3_600_000;
export const PASSKEY_IDLE_MS = 90 * 24 * 3_600_000;

export type SessionKind = 'password' | 'passkey';

/** Only a row marked 'passkey' that still has its key gets the long life; anything else is strict. */
export function sessionKind(row: { kind: string; passkeyId: string | null }): SessionKind {
  return row.kind === 'passkey' && row.passkeyId !== null ? 'passkey' : 'password';
}

/** Password: 12 hours from sign-in, no renewal. Passkey: 90 days from the last use. */
export function expiryFrom(kind: SessionKind, nowMs: number): Date {
  return new Date(nowMs + (kind === 'passkey' ? PASSKEY_IDLE_MS : MAX_MS));
}

export function isSessionAlive(
  row: { kind: SessionKind; lastSeenAt: Date; expiresAt: Date },
  nowMs: number,
): boolean {
  const idleLimit = row.kind === 'passkey' ? PASSKEY_IDLE_MS : IDLE_MS;
  return nowMs - row.lastSeenAt.getTime() < idleLimit && nowMs < row.expiresAt.getTime();
}
