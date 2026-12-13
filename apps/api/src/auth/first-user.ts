import { users } from '@vigia/db';
import type { Db } from '@vigia/db';
import { encrypt } from '../security/crypto.ts';

export class FirstUserError extends Error {
  override name = 'FirstUserError';
}

export interface FirstUserInput {
  username: string;
  passwordHash: string;
  totpSecret: string;
  step: number;
}

/** Creates the one and only user. Fails with FirstUserError when a user already exists. */
export async function insertFirstUser(db: Db, masterKey: Buffer, input: FirstUserInput): Promise<void> {
  const existing = await db.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) {
    throw new FirstUserError('first-user: a user already exists; v1 supports only one');
  }
  await db.insert(users).values({
    username: input.username,
    passwordHash: input.passwordHash,
    totpSecretEnc: encrypt(input.totpSecret, masterKey),
    totpLastStep: input.step,
  });
}
