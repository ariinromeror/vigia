import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, repairerKeys, users } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../../test/db.ts';
import { firstServerId } from '../../noise/noise-fixtures.ts';
import { REPAIRER_KEY_RE } from './key-format.ts';
import { authenticateRepairerKey, createRepairerKey, listRepairerKeys, revokeRepairerKey } from './key-store.ts';

const T0 = new Date('2026-12-21T10:00:00.000Z');
const minutesLater = (n: number) => new Date(T0.getTime() + n * 60_000);

let db: Db;
let serverId: string;
let userId: string;

beforeEach(async () => {
  db = await createTestDb();
  serverId = await firstServerId(db);
  const [user] = await db
    .insert(users)
    .values({ username: 'owner', passwordHash: 'x', totpSecretEnc: 'x' })
    .returning();
  if (!user) throw new Error('test: user was not created');
  userId = user.id;
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

describe('createRepairerKey', () => {
  it('returns a key in the right format and its prefix', async () => {
    const made = await createRepairerKey(db, serverId, userId, T0);
    expect(made.key).toMatch(REPAIRER_KEY_RE);
    expect(made.prefix).toBe(made.key.slice(0, 8));
  });

  it('does not keep the key in any column of the table', async () => {
    const made = await createRepairerKey(db, serverId, userId, T0);
    const rows = await db.select().from(repairerKeys);
    expect(JSON.stringify(rows)).not.toContain(made.key);
    expect(JSON.stringify(rows)).not.toContain(made.key.slice(4));
  });

  it('revokes the old key when a second one is created', async () => {
    const first = await createRepairerKey(db, serverId, userId, T0);
    const second = await createRepairerKey(db, serverId, userId, minutesLater(1));
    expect(await authenticateRepairerKey(db, serverId, first.key, minutesLater(2))).toBeNull();
    expect(await authenticateRepairerKey(db, serverId, second.key, minutesLater(2))).toMatchObject({ keyId: second.id });
  });
});

describe('listRepairerKeys', () => {
  it('shows prefix and dates but never the hash', async () => {
    await createRepairerKey(db, serverId, userId, T0);
    const items = await listRepairerKeys(db, serverId);
    expect(items).toHaveLength(1);
    expect(Object.keys(items[0] ?? {}).sort()).toEqual(['createdAt', 'id', 'lastUsedAt', 'prefix', 'revokedAt']);
  });
});

describe('revokeRepairerKey', () => {
  it('revoked key stops at once', async () => {
    const made = await createRepairerKey(db, serverId, userId, T0);
    expect(await authenticateRepairerKey(db, serverId, made.key, minutesLater(1))).not.toBeNull();
    expect(await revokeRepairerKey(db, serverId, made.id, minutesLater(2))).toBe(true);
    expect(await authenticateRepairerKey(db, serverId, made.key, minutesLater(2))).toBeNull();
  });

  it('says false for a key that is already revoked or does not exist', async () => {
    const made = await createRepairerKey(db, serverId, userId, T0);
    await revokeRepairerKey(db, serverId, made.id, minutesLater(1));
    expect(await revokeRepairerKey(db, serverId, made.id, minutesLater(2))).toBe(false);
    expect(await revokeRepairerKey(db, serverId, '00000000-0000-4000-8000-000000000000', minutesLater(2))).toBe(false);
  });
});

describe('authenticateRepairerKey', () => {
  it('gives null for a key with a bad format without asking the database', async () => {
    let touched = false;
    const spyDb = new Proxy(db, {
      get(target, prop, receiver) {
        touched = true;
        return Reflect.get(target, prop, receiver) as unknown;
      },
    });
    expect(await authenticateRepairerKey(spyDb, serverId, 'vgr_nope', T0)).toBeNull();
    expect(await authenticateRepairerKey(spyDb, serverId, '', T0)).toBeNull();
    expect(touched).toBe(false);
  });

  it('gives null for a well-formed key that was never made', async () => {
    await createRepairerKey(db, serverId, userId, T0);
    expect(await authenticateRepairerKey(db, serverId, `vgr_${'A'.repeat(43)}`, T0)).toBeNull();
  });

  it('writes last_used_at at most once a minute', async () => {
    const made = await createRepairerKey(db, serverId, userId, T0);
    await authenticateRepairerKey(db, serverId, made.key, minutesLater(1));
    await authenticateRepairerKey(db, serverId, made.key, new Date(minutesLater(1).getTime() + 30_000));
    expect((await listRepairerKeys(db, serverId))[0]?.lastUsedAt).toBe(minutesLater(1).toISOString());
    await authenticateRepairerKey(db, serverId, made.key, minutesLater(3));
    expect((await listRepairerKeys(db, serverId))[0]?.lastUsedAt).toBe(minutesLater(3).toISOString());
  });
});
