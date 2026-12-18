import { createHash, randomBytes } from 'node:crypto';
import { panelDevices } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, eq } from 'drizzle-orm';

export const DEVICE_COOKIE = 'vigia_device';
export const DEVICE_COOKIE_MAX_AGE_S = 400 * 24 * 3600;

// 32 random bytes in base64url are exactly 43 characters; anything else is not ours.
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

/** Alert subject of a device: `panel:` plus 8 letters of its hash, never the cookie. */
export const deviceSubject = (token: string): string => `panel:${hashToken(token).slice(0, 8)}`;

/**
 * Known cookie: updates lastSeenAt. Missing or unknown: a new random token and a new row.
 * Only the hash of the token is stored.
 */
export async function rememberPanelDevice(
  db: Db,
  serverId: string,
  token: string | undefined,
  label: string,
  now: Date,
): Promise<{ token: string; isNew: boolean }> {
  if (token !== undefined && TOKEN_SHAPE.test(token)) {
    const known = await db
      .update(panelDevices)
      .set({ lastSeenAt: now })
      .where(and(eq(panelDevices.serverId, serverId), eq(panelDevices.keyHash, hashToken(token))))
      .returning();
    if (known.length > 0) return { token, isNew: false };
  }
  const fresh = randomBytes(32).toString('base64url');
  await db
    .insert(panelDevices)
    .values({ serverId, keyHash: hashToken(fresh), label, firstSeenAt: now, lastSeenAt: now });
  return { token: fresh, isNew: true };
}
