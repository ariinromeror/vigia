import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { noiseRules } from './noise-rules.ts';
import { problems } from './problems.ts';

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

const rule = (serverId: string) => ({
  serverId,
  source: 'container',
  subject: 'caddy',
  pattern: 'Interface "*" not found.',
  reason: 'Leftover ports',
  proposedBy: 'claude',
});

describe('noise_rules schema', () => {
  it('applies defaults to a new rule', async () => {
    const t = await seeded();
    const [row] = await t.db.insert(noiseRules).values(rule(t.serverId)).returning();
    expect(row).toMatchObject({ status: 'proposed', mutedCount: 0, approvedAt: null, removedAt: null, lastMutedAt: null });
    expect(row?.createdAt).toBeInstanceOf(Date);
  });

  it('leaves muted_by null when the rule is deleted', async () => {
    const t = await seeded();
    const [created] = await t.db.insert(noiseRules).values(rule(t.serverId)).returning();
    if (!created) throw new Error('test: rule missing');
    const [problem] = await t.db
      .insert(problems)
      .values({
        serverId: t.serverId,
        fingerprint: 'f1',
        source: 'container',
        kind: 'app-error',
        title: 'Boom',
        sample: 'boom',
        count: 1,
        firstSeen: new Date(),
        lastSeen: new Date(),
        mutedBy: created.id,
      })
      .returning();
    expect(problem?.mutedBy).toBe(created.id);
    await t.db.delete(noiseRules).where(eq(noiseRules.id, created.id));
    const [after] = await t.db.select().from(problems);
    expect(after?.mutedBy).toBeNull();
  });

  it('is removed with its server', async () => {
    const t = await seeded();
    await t.db.insert(noiseRules).values(rule(t.serverId));
    await t.db.delete(servers);
    expect(await t.db.select().from(noiseRules)).toHaveLength(0);
  });
});
