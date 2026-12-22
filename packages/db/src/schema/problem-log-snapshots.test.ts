import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { problemLogSnapshots } from './problem-log-snapshots.ts';
import { problems } from './problems.ts';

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

const LINES = [{ at: '2026-12-21T10:00:00.000Z', stream: 'stderr', text: 'boom' }];

describe('problem_log_snapshots schema', () => {
  it('keeps the lines as json and is not truncated by default', async () => {
    const t = await seeded();
    await t.db.insert(problemLogSnapshots).values({ serverId: t.serverId, problemId: t.problemId, appName: 'web', lines: LINES });
    const [row] = await t.db.select().from(problemLogSnapshots);
    expect(row?.lines).toEqual(LINES);
    expect(row?.truncated).toBe(false);
  });

  it('is deleted together with its problem', async () => {
    const t = await seeded();
    await t.db.insert(problemLogSnapshots).values({ serverId: t.serverId, problemId: t.problemId, appName: 'web', lines: LINES });
    await t.db.delete(problems).where(eq(problems.id, t.problemId));
    expect(await t.db.select().from(problemLogSnapshots)).toHaveLength(0);
  });
});
