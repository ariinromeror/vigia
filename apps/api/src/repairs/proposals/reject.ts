import type { ProposalView } from '@vigia/shared';
import { RepairError } from '../repair-errors.ts';
import { moveRepair } from '../repair-store.ts';
import { whyNotTaken } from './approve.ts';
import { auditAs } from './proposal-audit.ts';
import type { ProposalDeps } from './proposal-deps.ts';
import { finishProposal, getProposal } from './proposal-store.ts';

/** The owner says no (no code: saying no only takes power away). The repair goes back to in-progress. */
export async function rejectProposal(
  deps: ProposalDeps,
  i: { proposalId: string; user: string; device?: string },
): Promise<ProposalView> {
  const at = new Date(deps.now());
  const row = await finishProposal(deps.db, deps.serverId, i.proposalId, 'waiting', 'rejected', { by: i.user, now: at });
  if (!row) throw await whyNotTaken(deps, i.proposalId);
  try {
    await moveRepair(deps.db, deps.serverId, row.repairId, 'in-progress', at, { actor: i.user });
  } catch (err) {
    // The repair could not move: the proposal goes back to waiting so the pair never disagrees.
    await finishProposal(deps.db, deps.serverId, row.id, 'rejected', 'waiting').catch((cause: unknown) => {
      deps.log.error({ err: cause }, 'repairs: REJECT_UNDO_FAILED');
    });
    throw err;
  }
  await auditAs(deps, { user: i.user, device: i.device ?? 'unknown' }, {
    event: 'repair.rejected',
    target: row.id,
    detail: { action: row.kind, ...(row.app === null ? {} : { app: row.app }) },
    result: 'ok',
  });
  const view = await getProposal(deps.db, deps.serverId, row.id);
  if (!view) throw new RepairError('REPAIR_PROPOSAL_NOT_FOUND', 'repair: the proposal vanished');
  return view;
}
