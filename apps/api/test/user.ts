import { Secret, TOTP } from 'otpauth';
import { hashPassword } from '../src/auth/password.ts';
import { createTotpSecret } from '../src/auth/totp.ts';
import type { Db } from '../src/db/client.ts';
import { users } from '../src/db/schema.ts';
import { encrypt } from '../src/security/crypto.ts';

export const TEST_PASSWORD = 'correct horse battery';

let cachedHash: string | undefined;

export async function createTestUser(
  db: Db,
  masterKey: Buffer,
  username = 'arin',
): Promise<{ id: string; secret: string }> {
  cachedHash ??= await hashPassword(TEST_PASSWORD);
  const secret = createTotpSecret();
  const rows = await db
    .insert(users)
    .values({
      username,
      passwordHash: cachedHash,
      totpSecretEnc: encrypt(secret, masterKey),
      totpLastStep: null,
    })
    .returning();
  const row = rows[0];
  if (!row) throw new Error('test: user insert returned no row');
  return { id: row.id, secret };
}

export function codeAt(secret: string, ms: number): string {
  return new TOTP({
    secret: Secret.fromBase32(secret),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  }).generate({ timestamp: ms });
}
