import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, closeDb, createDb, problems, repairProposals, repairs, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { runProposalExpiry } from './proposal-expiry.ts';

const HOUR = 3_600_000;
const CREATED = new Date('2026-12-10T10:00:00.000Z');
const at = (hours: number, extraMs = 0) => new Date(CREATED.getTime() + hours * HOUR + extraMs);

let db: Db;
let serverId: string;

beforeEach(async () => {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  serverId = server?.id ?? '';
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

/** A repair in `waiting` with one proposal that expires 24 hours after CREATED. */
async function waiting(status = 'waiting'): Promise<{ repairId: string; proposalId: string }> {
  const [problem] = await db
    .insert(problems)
    .values({ serverId, fingerprint: `fp-${String(Math.random())}`, source: 'container', kind: 'app-error', title: 'Boom', sample: 'boom', apps: ['shop'], count: 1, firstSeen: CREATED, lastSeen: CREATED })
    .returning();
  const [repair] = await db
    .insert(repairs)
    .values({ serverId, problemId: problem?.id ?? '', state: 'waiting', origin: 'repairer', problemOpenedAt: CREATED })
    .returning();
  const [proposal] = await db
    .insert(repairProposals)
    .values({ serverId, repairId: repair?.id ?? '', kind: 'restart', app: 'shop', reason: 'r', status, createdAt: CREATED, expiresAt: at(24) })
    .returning();
  return { repairId: repair?.id ?? '', proposalId: proposal?.id ?? '' };
}

const proposalOf = async (id: string) => (await db.select().from(repairProposals).where(eq(repairProposals.id, id)))[0];
const repairOf = async (id: string) => (await db.select().from(repairs).where(eq(repairs.id, id)))[0];
const run = (now: Date) => runProposalExpiry({ db, serverId, now: () => now });

describe('runProposalExpiry', () => {
  it('at the 24 hour mark the proposal expires and the repair is in progress again', async () => {
    const { proposalId, repairId } = await waiting();
    expect(await run(at(24))).toEqual({ expired: 1 });
    expect(await proposalOf(proposalId)).toMatchObject({ status: 'expired' });
    expect(await repairOf(repairId)).toMatchObject({ state: 'in-progress', updatedAt: at(24) });
  });

  it('one second before the 24 hours nothing changes', async () => {
    const { proposalId, repairId } = await waiting();
    expect(await run(at(24, -1000))).toEqual({ expired: 0 });
    expect((await proposalOf(proposalId))?.status).toBe('waiting');
    expect((await repairOf(repairId))?.state).toBe('waiting');
  });

  it('leaves alone a proposal that is not waiting', async () => {
    const { proposalId } = await waiting('running');
    expect(await run(at(30))).toEqual({ expired: 0 });
    expect((await proposalOf(proposalId))?.status).toBe('running');
  });

  it('a proposal stuck in running for over 10 minutes fails with timeout and its repair fails too', async () => {
    const { proposalId, repairId } = await waiting('running');
    await db.update(repairProposals).set({ decidedAt: at(1) }).where(eq(repairProposals.id, proposalId));
    expect(await run(at(1, 11 * 60_000))).toEqual({ expired: 0 });
    expect(await proposalOf(proposalId)).toMatchObject({ status: 'failed', resultReason: 'timeout' });
    expect(await repairOf(repairId)).toMatchObject({ state: 'failed', failReason: 'timeout' });
  });

  it('a running proposal younger than 10 minutes is left to finish', async () => {
    const { proposalId, repairId } = await waiting('running');
    await db.update(repairProposals).set({ decidedAt: at(1) }).where(eq(repairProposals.id, proposalId));
    await run(at(1, 9 * 60_000));
    expect((await proposalOf(proposalId))?.status).toBe('running');
    expect((await repairOf(repairId))?.state).toBe('waiting');
  });

  it('writes one audit line for the repair state change', async () => {
    const { repairId } = await waiting();
    await run(at(25));
    const lines = (await db.select().from(auditLog)).filter((l) => l.event === 'repair.state');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ actor: 'vigia', target: repairId, detail: { from: 'waiting', to: 'in-progress', reason: 'expired' } });
  });

  it('a second run does nothing more', async () => {
    await waiting();
    await run(at(25));
    expect(await run(at(26))).toEqual({ expired: 0 });
  });

  it('keeps going and reports nothing when the table is missing', async () => {
    await db.execute((await import('drizzle-orm')).sql`drop table repair_proposals cascade`);
    const warnings: string[] = [];
    expect(await runProposalExpiry({ db, serverId, now: () => at(30), log: (m) => warnings.push(m) })).toEqual({ expired: 0 });
    expect(warnings[0]).toContain('PROPOSAL_EXPIRY_FAILED');
  });
});
