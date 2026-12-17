import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { appCards } from './app-cards.ts';
import { servers } from './auth.ts';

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

describe('app_cards schema', () => {
  it('applies defaults to a new row', async () => {
    const t = await seeded();
    const [row] = await t.db.insert(appCards).values({ serverId: t.serverId, appName: 'web' }).returning();
    expect(row).toMatchObject({ kind: 'real', manageable: false, displayName: null, repo: null });
    expect(row?.updatedAt).toBeInstanceOf(Date);
  });

  it('allows one card per server and app', async () => {
    const t = await seeded();
    const card = { serverId: t.serverId, appName: 'web' };
    await t.db.insert(appCards).values(card);
    await expect(t.db.insert(appCards).values(card).execute()).rejects.toThrow();
  });

  it('is removed with its server', async () => {
    const t = await seeded();
    await t.db.insert(appCards).values({ serverId: t.serverId, appName: 'web' });
    await t.db.delete(servers);
    expect(await t.db.select().from(appCards)).toHaveLength(0);
  });
});
