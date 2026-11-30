import type { LoginRequest } from '@vigia/shared';
import { eq, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { users } from '../db/schema.ts';
import { decrypt } from '../security/crypto.ts';
import { nextLockState, retryAfterSeconds } from './lockout.ts';
import { DUMMY_HASH, verifyPassword } from './password.ts';
import { checkTotp } from './totp.ts';
import { UsernameError, normalizeUsername } from './username.ts';

export type LoginResult =
  | { ok: true; userId: string; username: string }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'locked'; retryAfterSeconds: number };

interface LoginDeps {
  db: Db;
  masterKey: Buffer;
  now: number;
}

const INVALID = { ok: false, reason: 'invalid' } as const;

function parseUsername(raw: string): string | null {
  try {
    return normalizeUsername(raw);
  } catch (error) {
    if (error instanceof UsernameError) return null;
    throw error;
  }
}

export async function attemptLogin(deps: LoginDeps, input: LoginRequest): Promise<LoginResult> {
  const { db, masterKey, now } = deps;
  const username = parseUsername(input.username);
  const user = username === null ? undefined : (
    await db.select().from(users).where(eq(users.username, username))
  )[0];
  if (!user) {
    await verifyPassword(DUMMY_HASH, input.password);
    return INVALID;
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > now) {
    return {
      ok: false,
      reason: 'locked',
      retryAfterSeconds: retryAfterSeconds(user.lockedUntil, now),
    };
  }
  const passwordOk = await verifyPassword(user.passwordHash, input.password);
  const totp = passwordOk
    ? checkTotp(decrypt(user.totpSecretEnc, masterKey), input.totp, now, user.totpLastStep)
    : ({ ok: false } as const);
  if (!totp.ok) {
    await db.update(users).set(nextLockState(user.failedLogins, now)).where(eq(users.id, user.id));
    return INVALID;
  }
  const updated = await db
    .update(users)
    .set({ failedLogins: 0, lockedUntil: null, totpLastStep: totp.step })
    .where(
      sql`${users.id} = ${user.id} and (${users.totpLastStep} is null or ${users.totpLastStep} < ${totp.step})`,
    )
    .returning();
  if (updated.length === 0) return INVALID;
  return { ok: true, userId: user.id, username: user.username };
}
