import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export class CryptoError extends Error {
  override name = 'CryptoError';
}

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

function assertKey(key: Buffer): void {
  if (key.length !== 32) throw new CryptoError('crypto: key must be 32 bytes');
}

export function encrypt(plain: string, key: Buffer): string {
  assertKey(key);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const parts = [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64'));
  return `v1:${parts.join(':')}`;
}

export function decrypt(blob: string, key: Buffer): string {
  assertKey(key);
  const parts = blob.split(':');
  const [version, ivB64, tagB64, dataB64] = parts;
  if (parts.length !== 4 || version !== 'v1') {
    throw new CryptoError('crypto: unknown blob format');
  }
  const iv = Buffer.from(ivB64 ?? '', 'base64');
  const tag = Buffer.from(tagB64 ?? '', 'base64');
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new CryptoError('crypto: unknown blob format');
  }
  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
    decipher.setAuthTag(tag);
    const data = Buffer.from(dataB64 ?? '', 'base64');
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch (cause) {
    throw new CryptoError('crypto: decryption failed (wrong key or altered data)', { cause });
  }
}
