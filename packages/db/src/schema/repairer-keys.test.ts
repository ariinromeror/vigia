import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { repairerKeys } from './repairer-keys.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function seeded(): Promise<{ db: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return { db, serverId: server.id };
}

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);

describe('repairer_keys schema', () => {
  it('allows only one active key per server', async () => {
    const t = await seeded();
    await t.db.insert(repairerKeys).values({ serverId: t.serverId, keyHash: HASH_A, prefix: 'vgr_AbCd' });
    await expect(
      t.db.insert(repairerKeys).values({ serverId: t.serverId, keyHash: HASH_B, prefix: 'vgr_EfGh' }),
    ).rejects.toThrow();
  });

  it('allows a new active key once the old one is revoked', async () => {
    const t = await seeded();
    await t.db
      .insert(repairerKeys)
      .values({ serverId: t.serverId, keyHash: HASH_A, prefix: 'vgr_AbCd', revokedAt: new Date() });
    await t.db.insert(repairerKeys).values({ serverId: t.serverId, keyHash: HASH_B, prefix: 'vgr_EfGh' });
    expect(await t.db.select().from(repairerKeys)).toHaveLength(2);
  });

  it('rejects a repeated hash', async () => {
    const t = await seeded();
    await t.db
      .insert(repairerKeys)
      .values({ serverId: t.serverId, keyHash: HASH_A, prefix: 'vgr_AbCd', revokedAt: new Date() });
    await expect(
      t.db.insert(repairerKeys).values({ serverId: t.serverId, keyHash: HASH_A, prefix: 'vgr_AbCd' }),
    ).rejects.toThrow();
  });
});
