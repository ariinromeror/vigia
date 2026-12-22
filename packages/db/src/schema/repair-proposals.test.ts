import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { problems } from './problems.ts';
import { repairProposals } from './repair-proposals.ts';
import { repairs } from './repairs.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function seeded(): Promise<{ db: Db; serverId: string; repairId: string; problemId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  const [problem] = await db
    .insert(problems)
    .values({ serverId: server.id, fingerprint: 'f1', source: 'container', kind: 'app-error', title: 'Boom', sample: 'boom', count: 1, firstSeen: new Date(), lastSeen: new Date() })
    .returning();
  if (!problem) throw new Error('test: problem missing');
  const [repair] = await db
    .insert(repairs)
    .values({ serverId: server.id, problemId: problem.id, state: 'in-progress', origin: 'repairer', problemOpenedAt: new Date() })
    .returning();
  if (!repair) throw new Error('test: repair missing');
  return { db, serverId: server.id, repairId: repair.id, problemId: problem.id };
}

const proposal = (t: { serverId: string; repairId: string }, over: Record<string, unknown> = {}) => ({
  serverId: t.serverId,
  repairId: t.repairId,
  kind: 'restart',
  app: 'shop',
  reason: 'It hung',
  status: 'waiting',
  expiresAt: new Date(Date.now() + 3600_000),
  ...over,
});

describe('repair_proposals schema', () => {
  it('rejects a kind outside the closed list', async () => {
    const t = await seeded();
    await expect(t.db.insert(repairProposals).values(proposal(t, { kind: 'shell' }))).rejects.toThrow();
    await expect(t.db.insert(repairProposals).values(proposal(t, { kind: 'delete-volume' }))).rejects.toThrow();
  });

  it('accepts each of the five kinds', async () => {
    const t = await seeded();
    for (const kind of ['restart', 'stop', 'start', 'backup', 'free-space']) {
      await t.db.insert(repairProposals).values(proposal(t, { kind, status: 'done' }));
    }
    expect(await t.db.select().from(repairProposals)).toHaveLength(5);
  });

  it('rejects a status outside the list', async () => {
    const t = await seeded();
    await expect(t.db.insert(repairProposals).values(proposal(t, { status: 'approved' }))).rejects.toThrow();
  });

  it('rejects a reason of more than 1000 characters', async () => {
    const t = await seeded();
    await expect(t.db.insert(repairProposals).values(proposal(t, { reason: 'x'.repeat(1001) }))).rejects.toThrow();
    await t.db.insert(repairProposals).values(proposal(t, { reason: 'x'.repeat(1000) }));
  });

  it('allows one waiting proposal per repair, and as many finished ones as needed', async () => {
    const t = await seeded();
    await t.db.insert(repairProposals).values(proposal(t));
    await expect(t.db.insert(repairProposals).values(proposal(t))).rejects.toThrow();
    await t.db.insert(repairProposals).values(proposal(t, { status: 'rejected' }));
    await t.db.insert(repairProposals).values(proposal(t, { status: 'expired' }));
    expect(await t.db.select().from(repairProposals)).toHaveLength(3);
  });

  it('deleting the repair deletes its proposals', async () => {
    const t = await seeded();
    await t.db.insert(repairProposals).values(proposal(t));
    await t.db.delete(repairs).where(eq(repairs.id, t.repairId));
    expect(await t.db.select().from(repairProposals)).toHaveLength(0);
  });
});
