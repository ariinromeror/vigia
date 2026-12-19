import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers, users } from './auth.ts';
import { lastVisits } from './visits.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function seeded(): Promise<{ db: Db; serverId: string; userId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  const [user] = await db
    .insert(users)
    .values({ username: 'ana', passwordHash: 'x', totpSecretEnc: 'y' })
    .returning();
  if (!user) throw new Error('test: user was not created');
  return { db, serverId: server.id, userId: user.id };
}

const visit = (serverId: string, userId: string) => ({
  serverId,
  userId,
  lastSeenAt: new Date('2026-12-19T10:00:00Z'),
});

describe('last_visits schema', () => {
  it('keeps one row per server and user', async () => {
    const t = await seeded();
    await t.db.insert(lastVisits).values(visit(t.serverId, t.userId));
    await expect(t.db.insert(lastVisits).values(visit(t.serverId, t.userId))).rejects.toThrow();
  });

  it('is removed with its user', async () => {
    const t = await seeded();
    await t.db.insert(lastVisits).values(visit(t.serverId, t.userId));
    await t.db.delete(users).where(eq(users.id, t.userId));
    expect(await t.db.select().from(lastVisits)).toHaveLength(0);
  });

  it('is removed with its server', async () => {
    const t = await seeded();
    await t.db.insert(lastVisits).values(visit(t.serverId, t.userId));
    await t.db.delete(servers).where(eq(servers.id, t.serverId));
    expect(await t.db.select().from(lastVisits)).toHaveLength(0);
  });
});
