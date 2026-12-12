import { and, eq } from 'drizzle-orm';
import { decrypt, encrypt } from '@vigia/shared/crypto';
import type { Db } from '../client.ts';
import { aiConnections } from '../schema/ai.ts';

export interface ConnectionView {
  provider: string;
  last4: string;
  updatedAt: Date;
}

/** Saves (or replaces) the key of a provider: encrypted with the master key, last 4 kept apart. */
export async function upsertConnection(
  db: Db,
  serverId: string,
  provider: string,
  plainKey: string,
  masterKey: Buffer,
  now: Date,
): Promise<void> {
  const values = {
    keyCipher: encrypt(plainKey, masterKey),
    last4: plainKey.slice(-4),
    updatedAt: now,
  };
  await db
    .insert(aiConnections)
    .values({ serverId, provider, ...values })
    .onConflictDoUpdate({ target: [aiConnections.serverId, aiConnections.provider], set: values });
}

/** What the panel may show: provider, last 4 and date. Never the cipher. */
export async function listConnections(db: Db, serverId: string): Promise<ConnectionView[]> {
  return db
    .select({
      provider: aiConnections.provider,
      last4: aiConnections.last4,
      updatedAt: aiConnections.updatedAt,
    })
    .from(aiConnections)
    .where(eq(aiConnections.serverId, serverId));
}

/** For the worker only: decrypts the key right before calling the provider. */
export async function readConnectionKey(
  db: Db,
  serverId: string,
  provider: string,
  masterKey: Buffer,
): Promise<string | undefined> {
  const [row] = await db
    .select({ keyCipher: aiConnections.keyCipher })
    .from(aiConnections)
    .where(and(eq(aiConnections.serverId, serverId), eq(aiConnections.provider, provider)));
  return row ? decrypt(row.keyCipher, masterKey) : undefined;
}

export async function deleteConnection(db: Db, serverId: string, provider: string): Promise<void> {
  await db
    .delete(aiConnections)
    .where(and(eq(aiConnections.serverId, serverId), eq(aiConnections.provider, provider)));
}
