import { createHash, randomBytes } from 'node:crypto';

/** `vgr_` plus 32 random bytes in base64url (43 characters): 47 in all. */
export const REPAIRER_KEY_RE = /^vgr_[A-Za-z0-9_-]{43}$/;

/** sha256 hex. No salt: the key already has 256 random bits, so there is nothing to guess. */
export function hashRepairerKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** A new key, its hash (what is stored) and its first 8 characters (what is shown to recognise it). */
export function newRepairerKey(): { key: string; hash: string; prefix: string } {
  const key = `vgr_${randomBytes(32).toString('base64url')}`;
  return { key, hash: hashRepairerKey(key), prefix: key.slice(0, 8) };
}
