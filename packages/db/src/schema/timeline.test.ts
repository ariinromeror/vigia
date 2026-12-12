import { afterEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { problems } from './problems.ts';
import { timelineEvents } from './timeline.ts';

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

describe('timeline schema', () => {
  it('applies defaults to a new timeline event', async () => {
    const { db: d, serverId } = await setup();
    const [row] = await d.insert(timelineEvents).values({ serverId, at: new Date(), kind: 'ssh-login' }).returning();
    expect(row?.data).toEqual({});
    expect(row?.endedAt).toBeNull();
  });

  it('rejects the same dedupe key twice on one server', async () => {
    const { db: d, serverId } = await setup();
    const v = { serverId, at: new Date(), kind: 'ssh-login', dedupeKey: 'k' };
    await d.insert(timelineEvents).values(v);
    await expect(d.insert(timelineEvents).values(v)).rejects.toThrow();
  });

  it('allows many rows without a dedupe key', async () => {
    const { db: d, serverId } = await setup();
    const v = { serverId, at: new Date(), kind: 'app-down' };
    await d.insert(timelineEvents).values([v, v]);
    expect(await d.select().from(timelineEvents)).toHaveLength(2);
  });

  it('deleting a problem sets problem_id to null on its timeline events', async () => {
    const { db: d, serverId } = await setup();
    const now = new Date();
    const [p] = await d
      .insert(problems)
      .values({ serverId, fingerprint: 'f', source: 's', kind: 'k', title: 't', sample: 's', count: 1, firstSeen: now, lastSeen: now })
      .returning();
    if (!p) throw new Error('test: problem not inserted');
    await d.insert(timelineEvents).values({ serverId, at: now, kind: 'problem-new', problemId: p.id });
    await d.delete(problems).where(eq(problems.id, p.id));
    const rows = await d.select().from(timelineEvents);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.problemId).toBeNull();
  });
});
