import { createHash, randomBytes } from 'node:crypto';

// Crockford base32: no I, L, O, U.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 12;

/** A one-use setup code such as "7KQ2-M9XD-4TRB": 12 characters, 60 bits of randomness. */
export function newSetupCode(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let raw = '';
  // 256 is a multiple of 32, so the modulo adds no bias.
  for (const byte of bytes) raw += ALPHABET.charAt(byte % 32);
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`;
}

/** What a person may type: spaces, dashes and lowercase are fine; O, I and L read as 0, 1 and 1. */
export function normalizeSetupCode(input: string): string {
  return input
    .replace(/[\s-]/g, '')
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function hashSetupCode(code: string): string {
  return createHash('sha256').update(normalizeSetupCode(code)).digest('hex');
}
