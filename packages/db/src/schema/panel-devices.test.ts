import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { panelDevices } from './panel-devices.ts';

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

const device = (serverId: string, keyHash = 'h1') => ({
  serverId,
  keyHash,
  label: 'Firefox on Linux',
  firstSeenAt: new Date('2026-12-18T10:00:00Z'),
  lastSeenAt: new Date('2026-12-18T10:00:00Z'),
});

describe('panel_devices schema', () => {
  it('stores one row per server and cookie hash', async () => {
    const t = await seeded();
    await t.db.insert(panelDevices).values(device(t.serverId));
    await expect(t.db.insert(panelDevices).values(device(t.serverId))).rejects.toThrow();
    await t.db.insert(panelDevices).values(device(t.serverId, 'h2'));
    expect(await t.db.select().from(panelDevices)).toHaveLength(2);
  });

  it('is removed with its server', async () => {
    const t = await seeded();
    await t.db.insert(panelDevices).values(device(t.serverId));
    await t.db.delete(servers).where(eq(servers.id, t.serverId));
    expect(await t.db.select().from(panelDevices)).toHaveLength(0);
  });
});
