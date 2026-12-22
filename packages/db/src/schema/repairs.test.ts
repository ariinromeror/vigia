import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { problems } from './problems.ts';
import { repairNotes, repairs } from './repairs.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function seeded(): Promise<{ db: Db; serverId: string; problemId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  const [problem] = await db
    .insert(problems)
    .values({
      serverId: server.id,
      fingerprint: 'f1',
      source: 'container',
      kind: 'app-error',
      title: 'Boom',
      sample: 'boom',
      count: 1,
      firstSeen: new Date(),
      lastSeen: new Date(),
    })
    .returning();
  if (!problem) throw new Error('test: problem missing');
  return { db, serverId: server.id, problemId: problem.id };
}

const repair = (t: { serverId: string; problemId: string }, state = 'to-repair') => ({
  serverId: t.serverId,
  problemId: t.problemId,
  state,
  origin: 'panel',
  problemOpenedAt: new Date(),
});

describe('repairs schema', () => {
  it('rejects a state outside the list', async () => {
    const t = await seeded();
    await expect(t.db.insert(repairs).values(repair(t, 'done'))).rejects.toThrow();
  });

  it('rejects an origin outside the list', async () => {
    const t = await seeded();
    await expect(t.db.insert(repairs).values({ ...repair(t), origin: 'phone' })).rejects.toThrow();
  });

  it('rejects a second active repair of the same problem', async () => {
    const t = await seeded();
    await t.db.insert(repairs).values(repair(t, 'to-repair'));
    await expect(t.db.insert(repairs).values(repair(t, 'watching'))).rejects.toThrow();
  });

  it('lets an active and a failed repair of the same problem live together', async () => {
    const t = await seeded();
    await t.db.insert(repairs).values(repair(t, 'failed'));
    await t.db.insert(repairs).values(repair(t, 'in-progress'));
    await t.db.insert(repairs).values(repair(t, 'repaired'));
    expect(await t.db.select().from(repairs)).toHaveLength(3);
  });

  it('rejects a summary of more than 2000 characters', async () => {
    const t = await seeded();
    await expect(t.db.insert(repairs).values({ ...repair(t), summary: 'x'.repeat(2001) })).rejects.toThrow();
  });

  it('rejects a note of more than 4000 characters', async () => {
    const t = await seeded();
    const [row] = await t.db.insert(repairs).values(repair(t)).returning();
    if (!row) throw new Error('test: repair missing');
    const note = { serverId: t.serverId, repairId: row.id, at: new Date(), author: 'claude' };
    await expect(t.db.insert(repairNotes).values({ ...note, body: 'x'.repeat(4001) })).rejects.toThrow();
    await t.db.insert(repairNotes).values({ ...note, body: 'x'.repeat(4000) });
  });

  it('deleting the problem deletes its repairs and their notes', async () => {
    const t = await seeded();
    const [row] = await t.db.insert(repairs).values(repair(t)).returning();
    if (!row) throw new Error('test: repair missing');
    await t.db
      .insert(repairNotes)
      .values({ serverId: t.serverId, repairId: row.id, at: new Date(), author: 'claude', body: 'hi' });
    await t.db.delete(problems).where(eq(problems.id, t.problemId));
    expect(await t.db.select().from(repairs)).toHaveLength(0);
    expect(await t.db.select().from(repairNotes)).toHaveLength(0);
  });
});
