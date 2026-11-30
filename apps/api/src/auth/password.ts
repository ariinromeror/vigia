import { hash, verify } from '@node-rs/argon2';

const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}

// Hash of an unknown random password: verified for unknown users so login takes the same time.
export const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$x7O2yloO6PPqeDqTodS60g$tnpUj6xGQ6+3SdmXApbKQ34N2lCzcBKuMMDLbiBUX1Y';
