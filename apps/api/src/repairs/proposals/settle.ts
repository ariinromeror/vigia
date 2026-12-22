import { insertTimelineEvent } from '@vigia/db';
import type { ProposalView, RepairFailReason } from '@vigia/shared';
import { RepairError } from '../repair-errors.ts';
import { moveRepair } from '../repair-store.ts';
import { auditAs } from './proposal-audit.ts';
import type { Who } from './proposal-audit.ts';
import type { ProposalDeps } from './proposal-deps.ts';
import { finishProposal, getProposal } from './proposal-store.ts';
import type { ProposalRow } from './proposal-store.ts';

export type Outcome = RepairFailReason | 'stale' | null;

/** What the owner approved, in one short phrase: "restart shop". */
export const phrase = (p: ProposalRow): string => (p.app === null ? p.kind : `${p.kind} ${p.app}`);

/** After the piece ran: closes the proposal and moves the repair as the outcome says. */
export async function settle(deps: ProposalDeps, who: Who, p: ProposalRow, outcome: Outcome): Promise<ProposalView> {
  const { db, serverId } = deps;
  const at = new Date(deps.now());
  const detail = { action: p.kind, ...(p.app === null ? {} : { app: p.app }) };
  if (outcome === null) {
    await finishProposal(db, serverId, p.id, 'running', 'done');
    await moveRepair(db, serverId, p.repairId, 'watching', at, { summary: phrase(p), actor: who.user });
    await auditAs(deps, who, { event: 'repair.done', target: p.id, detail, result: 'ok' });
    await insertTimelineEvent(db, {
      serverId,
      at,
      kind: 'action',
      subject: phrase(p),
      appName: p.app,
      data: { action: p.kind, user: who.user },
    }).catch((err: unknown) => {
      deps.log.error({ err }, 'repairs: timeline event failed');
    });
    const view = await getProposal(db, serverId, p.id);
    if (!view) throw new RepairError('REPAIR_PROPOSAL_NOT_FOUND', 'repair: the proposal vanished');
    return view;
  }
  if (outcome === 'stale') {
    await finishProposal(db, serverId, p.id, 'running', 'stale', { resultReason: 'stale' });
    await moveRepair(db, serverId, p.repairId, 'in-progress', at, { actor: who.user });
    throw new RepairError('REPAIR_PROPOSAL_STALE', `repair: ${p.app ?? p.kind} changed since the proposal`);
  }
  await finishProposal(db, serverId, p.id, 'running', 'failed', { resultReason: outcome });
  await moveRepair(db, serverId, p.repairId, 'failed', at, { failReason: outcome, actor: who.user });
  await auditAs(deps, who, { event: 'repair.failed', target: p.id, detail: { ...detail, reason: outcome }, result: 'failed' });
  throw new RepairError('REPAIR_FAILED', `repair: ${phrase(p)} failed: ${outcome}`, { extra: { reason: outcome } });
}
