import { repairProposals, repairs, writeAudit } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { RepairState } from '@vigia/shared';
import { and, eq, lte } from 'drizzle-orm';
import { ScheduledJobError } from '../errors.ts';

export interface ProposalExpiryOptions {
  db: Db;
  serverId: string;
  now: () => Date;
  log?: (message: string) => void;
}

const STUCK_AFTER_MS = 10 * 60_000;

/**
 * A proposal still `running` 10 minutes after it was approved lost its API (restart or crash) in the middle.
 * What it did is unknown, so it fails with `timeout` and its repair fails with it: a new repair can start.
 */
async function failStuck(db: Db, serverId: string, at: Date, log: (message: string) => void): Promise<void> {
  const cutoff = new Date(at.getTime() - STUCK_AFTER_MS);
  const stuck = await db
    .update(repairProposals)
    .set({ status: 'failed', resultReason: 'timeout' })
    .where(and(eq(repairProposals.serverId, serverId), eq(repairProposals.status, 'running'), lte(repairProposals.decidedAt, cutoff)))
    .returning();
  for (const proposal of stuck) {
    const moved = await db
      .update(repairs)
      .set({ state: 'failed' satisfies RepairState, failReason: 'timeout', updatedAt: at })
      .where(and(eq(repairs.id, proposal.repairId), eq(repairs.serverId, serverId), eq(repairs.state, 'waiting' satisfies RepairState)))
      .returning();
    if (moved.length === 0) continue;
    await writeAudit(
      db,
      serverId,
      { actor: 'vigia', event: 'repair.failed', target: proposal.repairId, detail: { from: 'waiting', to: 'failed', reason: 'timeout' }, device: null, result: 'failed' },
      at,
    ).catch((cause: unknown) => {
      log(`worker: AUDIT_WRITE_FAILED (${cause instanceof Error ? cause.name : 'error'})`);
    });
  }
}

/**
 * A proposal nobody answered in 24 hours expires, and its repair goes back to `in-progress`
 * so Claude can propose again. Each step is one statement, so a late approval cannot get both.
 */
export async function runProposalExpiry({ db, serverId, now, log = console.warn }: ProposalExpiryOptions): Promise<{ expired: number }> {
  const result = { expired: 0 };
  try {
    const at = now();
    const late = await db
      .update(repairProposals)
      .set({ status: 'expired' })
      .where(and(eq(repairProposals.serverId, serverId), eq(repairProposals.status, 'waiting'), lte(repairProposals.expiresAt, at)))
      .returning();
    for (const proposal of late) {
      result.expired += 1;
      const moved = await db
        .update(repairs)
        .set({ state: 'in-progress' satisfies RepairState, updatedAt: at })
        .where(and(eq(repairs.id, proposal.repairId), eq(repairs.serverId, serverId), eq(repairs.state, 'waiting' satisfies RepairState)))
        .returning();
      if (moved.length === 0) continue;
      await writeAudit(
        db,
        serverId,
        {
          actor: 'vigia',
          event: 'repair.state',
          target: proposal.repairId,
          detail: { from: 'waiting', to: 'in-progress', reason: 'expired' },
          device: null,
          result: 'ok',
        },
        at,
      ).catch((cause: unknown) => {
        log(`worker: AUDIT_WRITE_FAILED (${cause instanceof Error ? cause.name : 'error'})`);
      });
    }
    await failStuck(db, serverId, at, log);
    return result;
  } catch (cause) {
    const failure = new ScheduledJobError('PROPOSAL_EXPIRY_FAILED', 'repairs: could not expire the proposals', { cause });
    log(`worker: ${failure.code} (${cause instanceof Error ? cause.name : 'error'})`);
    return { expired: 0 };
  }
}
