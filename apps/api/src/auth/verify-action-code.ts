import { eq, sql } from 'drizzle-orm';
import { users } from '@vigia/db';
import type { Db } from '@vigia/db';
import { decrypt } from '../security/crypto.ts';
import { checkTotp } from './totp.ts';

export interface VerifyActionCodeDeps {
  db: Db;
  masterKey: Buffer;
  now: number;
}

/**
 * Re-authentication with a fresh code. Shares `totp_last_step` with the login, so a code that
 * already served once (login or action) is 'used'. Never throws for a bad code.
 */
export async function verifyActionCode(
  deps: VerifyActionCodeDeps,
  userId: string,
  code: string,
): Promise<'ok' | 'invalid' | 'used'> {
  const { db, masterKey, now } = deps;
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return 'invalid';
  const secret = decrypt(user.totpSecretEnc, masterKey);
  // First without the used-step rule, to tell a wrong code from a repeated one.
  const fresh = checkTotp(secret, code, now, null);
  if (!fresh.ok) return 'invalid';
  if (!checkTotp(secret, code, now, user.totpLastStep).ok) return 'used';
  const updated = await db
    .update(users)
    .set({ totpLastStep: fresh.step })
    .where(
      sql`${users.id} = ${user.id} and (${users.totpLastStep} is null or ${users.totpLastStep} < ${fresh.step})`,
    )
    .returning();
  return updated.length === 0 ? 'used' : 'ok';
}
