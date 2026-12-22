import { problems, repairProposals, repairs } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { ProposalStatus, ProposalView, RepairKind } from '@vigia/shared';
import { and, desc, eq, gt } from 'drizzle-orm';

export type ProposalRow = typeof repairProposals.$inferSelect;

const columns = { proposal: repairProposals, title: problems.title, problemId: repairs.problemId };

function toView(r: { proposal: ProposalRow; title: string; problemId: string }): ProposalView {
  const p = r.proposal;
  return {
    id: p.id,
    repairId: p.repairId,
    problemId: r.problemId,
    problemTitle: r.title,
    kind: p.kind as RepairKind,
    app: p.app,
    reason: p.reason,
    status: p.status as ProposalStatus,
    createdAt: p.createdAt.toISOString(),
    expiresAt: p.expiresAt.toISOString(),
    preview: p.preview,
    resultReason: p.resultReason,
  };
}

function selectViews(db: Db) {
  return db
    .select(columns)
    .from(repairProposals)
    .innerJoin(repairs, eq(repairs.id, repairProposals.repairId))
    .innerJoin(problems, eq(problems.id, repairs.problemId));
}

export async function getProposal(db: Db, serverId: string, id: string): Promise<ProposalView | null> {
  const [row] = await selectViews(db).where(and(eq(repairProposals.id, id), eq(repairProposals.serverId, serverId)));
  return row ? toView(row) : null;
}

/** Proposals of one status, newest first. */
export async function listProposals(db: Db, serverId: string, status: ProposalStatus, limit = 50): Promise<ProposalView[]> {
  const rows = await selectViews(db)
    .where(and(eq(repairProposals.serverId, serverId), eq(repairProposals.status, status)))
    .orderBy(desc(repairProposals.createdAt), desc(repairProposals.id))
    .limit(limit);
  return rows.map(toView);
}

export async function insertProposal(db: Db, values: typeof repairProposals.$inferInsert): Promise<ProposalRow> {
  const [row] = await db.insert(repairProposals).values(values).returning();
  if (!row) throw new Error('proposals: the insert returned no row');
  return row;
}

export async function loadProposal(db: Db, serverId: string, id: string): Promise<ProposalRow | undefined> {
  const [row] = await db
    .select()
    .from(repairProposals)
    .where(and(eq(repairProposals.id, id), eq(repairProposals.serverId, serverId)));
  return row;
}

/**
 * Takes a waiting proposal with one statement: of two approvals at once, only one gets the row.
 * Returns undefined when it is not waiting, or it has expired.
 */
export async function takeProposal(db: Db, serverId: string, id: string, by: string, now: Date): Promise<ProposalRow | undefined> {
  const [row] = await db
    .update(repairProposals)
    .set({ status: 'running', decidedAt: now, decidedBy: by })
    .where(
      and(
        eq(repairProposals.id, id),
        eq(repairProposals.serverId, serverId),
        eq(repairProposals.status, 'waiting'),
        gt(repairProposals.expiresAt, now),
      ),
    )
    .returning();
  return row;
}

/** Closes a proposal that was running (or waiting, for a rejection) with its end status. */
export async function finishProposal(
  db: Db,
  serverId: string,
  id: string,
  from: ProposalStatus,
  to: ProposalStatus,
  extra: { resultReason?: string; by?: string; now?: Date } = {},
): Promise<ProposalRow | undefined> {
  const [row] = await db
    .update(repairProposals)
    .set({
      status: to,
      ...(extra.resultReason === undefined ? {} : { resultReason: extra.resultReason }),
      ...(extra.by === undefined ? {} : { decidedBy: extra.by }),
      ...(extra.now === undefined ? {} : { decidedAt: extra.now }),
    })
    .where(and(eq(repairProposals.id, id), eq(repairProposals.serverId, serverId), eq(repairProposals.status, from)))
    .returning();
  return row;
}
