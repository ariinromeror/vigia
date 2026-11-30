import { randomBytes } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { CryptoError, decrypt, encrypt } from './crypto.ts';

function flipDataByte(blob: string): string {
  const parts = blob.split(':');
  const data = Buffer.from(parts[3] ?? '', 'base64');
  data[0] = (data[0] ?? 0) ^ 0xff;
  parts[3] = data.toString('base64');
  return parts.join(':');
}

describe('crypto', () => {
  const key = randomBytes(32);

  it('decrypts what it encrypted', () => {
    expect(decrypt(encrypt('abc', key), key)).toBe('abc');
  });

  it('prefixes the blob with the v1 format marker', () => {
    expect(encrypt('abc', key).startsWith('v1:')).toBe(true);
  });

  it('produces different blobs for the same plaintext', () => {
    expect(encrypt('abc', key)).not.toBe(encrypt('abc', key));
  });

  it('throws CryptoError when the data was altered', () => {
    const blob = flipDataByte(encrypt('abc', key));
    expect(() => decrypt(blob, key)).toThrow(CryptoError);
  });

  it('throws CryptoError with a different key', () => {
    const blob = encrypt('abc', key);
    expect(() => decrypt(blob, randomBytes(32))).toThrow(CryptoError);
  });

  it('throws CryptoError on a malformed blob', () => {
    expect(() => decrypt('garbage', key)).toThrow(CryptoError);
  });
});
