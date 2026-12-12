import { afterEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { errorEvents, problemNotes, problems } from './problems.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function setup(): Promise<{ db: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return { db, serverId: server.id };
}

const now = new Date();
const problemRow = (serverId: string, fingerprint = 'fp1') => ({
  serverId,
  fingerprint,
  source: 'container',
  kind: 'app-error',
  title: 'boom',
  sample: 'boom',
  count: 1,
  firstSeen: now,
  lastSeen: now,
});
const eventRow = (serverId: string, problemId: string, eventKey = 'k1') => ({
  serverId,
  problemId,
  eventKey,
  at: now,
  source: 'container',
  kind: 'app-error',
  message: 'boom',
});

async function insertProblem(d: Db, serverId: string, fingerprint = 'fp1') {
  const [p] = await d.insert(problems).values(problemRow(serverId, fingerprint)).returning();
  if (!p) throw new Error('test: problem not inserted');
  return p;
}

describe('problems schema', () => {
  it('applies defaults to a new problem', async () => {
    const { db: d, serverId } = await setup();
    const p = await insertProblem(d, serverId);
    expect(p.status).toBe('open');
    expect(p.apps).toEqual([]);
    expect(p.reopenCount).toBe(0);
    expect(p.resolvedAt).toBeNull();
  });

  it('rejects a second problem with the same fingerprint on one server', async () => {
    const { db: d, serverId } = await setup();
    await insertProblem(d, serverId);
    await expect(insertProblem(d, serverId)).rejects.toThrow();
  });

  it('rejects a second event with the same key on one server', async () => {
    const { db: d, serverId } = await setup();
    const p = await insertProblem(d, serverId);
    await d.insert(errorEvents).values(eventRow(serverId, p.id));
    await expect(d.insert(errorEvents).values(eventRow(serverId, p.id))).rejects.toThrow();
  });

  it('deleting a problem deletes its events and note (cascade)', async () => {
    const { db: d, serverId } = await setup();
    const p = await insertProblem(d, serverId);
    await d.insert(errorEvents).values(eventRow(serverId, p.id));
    await d.insert(problemNotes).values({ problemId: p.id, body: 'seen it' });
    await d.delete(problems).where(eq(problems.id, p.id));
    expect(await d.select().from(errorEvents)).toHaveLength(0);
    expect(await d.select().from(problemNotes)).toHaveLength(0);
  });
});
