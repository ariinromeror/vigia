import { repairerKeys } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { RepairerKeyView } from '@vigia/shared';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { timingSafeEqual } from 'node:crypto';
import { REPAIRER_KEY_RE, hashRepairerKey, newRepairerKey } from './key-format.ts';

const LAST_USED_EVERY_MS = 60_000;

/** Makes a new key and, in the same transaction, revokes the active one. The key is returned once. */
export async function createRepairerKey(
  db: Db,
  serverId: string,
  userId: string,
  now: Date,
): Promise<{ id: string; key: string; prefix: string }> {
  const made = newRepairerKey();
  const id = await db.transaction(async (tx) => {
    await tx
      .update(repairerKeys)
      .set({ revokedAt: now })
      .where(and(eq(repairerKeys.serverId, serverId), isNull(repairerKeys.revokedAt)));
    const [row] = await tx
      .insert(repairerKeys)
      .values({ serverId, keyHash: made.hash, prefix: made.prefix, createdAt: now, createdBy: userId })
      .returning();
    if (!row) throw new Error('REPAIRER_KEY_NOT_SAVED: the key row was not returned');
    return row.id;
  });
  return { id, key: made.key, prefix: made.prefix };
}

/** Newest first. Never the hash. */
export async function listRepairerKeys(db: Db, serverId: string): Promise<RepairerKeyView[]> {
  const rows = await db
    .select()
    .from(repairerKeys)
    .where(eq(repairerKeys.serverId, serverId))
    .orderBy(desc(repairerKeys.createdAt));
  return rows.map((r) => ({
    id: r.id,
    prefix: r.prefix,
    createdAt: r.createdAt.toISOString(),
    lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
    revokedAt: r.revokedAt?.toISOString() ?? null,
  }));
}

/** True when an active key was revoked; false when it was already revoked or does not exist. */
export async function revokeRepairerKey(db: Db, serverId: string, id: string, now: Date): Promise<boolean> {
  const rows = await db
    .update(repairerKeys)
    .set({ revokedAt: now })
    .where(and(eq(repairerKeys.serverId, serverId), eq(repairerKeys.id, id), isNull(repairerKeys.revokedAt)))
    .returning();
  return rows.length > 0;
}

/** Finds the active key by its hash. A bad format never reaches the database. */
export async function authenticateRepairerKey(
  db: Db,
  serverId: string,
  raw: string,
  now: Date,
): Promise<{ keyId: string; prefix: string } | null> {
  if (!REPAIRER_KEY_RE.test(raw)) return null;
  const hash = hashRepairerKey(raw);
  const [row] = await db
    .select()
    .from(repairerKeys)
    .where(and(eq(repairerKeys.serverId, serverId), eq(repairerKeys.keyHash, hash), isNull(repairerKeys.revokedAt)));
  if (!row) return null;
  if (!timingSafeEqual(Buffer.from(row.keyHash), Buffer.from(hash))) return null;
  if (!row.lastUsedAt || now.getTime() - row.lastUsedAt.getTime() >= LAST_USED_EVERY_MS) {
    await db.update(repairerKeys).set({ lastUsedAt: now }).where(eq(repairerKeys.id, row.id));
  }
  return { keyId: row.id, prefix: row.prefix };
}
