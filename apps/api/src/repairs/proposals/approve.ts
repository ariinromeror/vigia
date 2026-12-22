import type { ProposalView, RepairKind } from '@vigia/shared';
import { PIECES } from '../kinds/index.ts';
import { RepairError } from '../repair-errors.ts';
import { auditStrict } from './proposal-audit.ts';
import type { ProposalDeps } from './proposal-deps.ts';
import { finishProposal, loadProposal, takeProposal } from './proposal-store.ts';
import { settle } from './settle.ts';
import type { Outcome } from './settle.ts';
import { checkCode } from './wrong-code.ts';

export interface ApproveInput {
  proposalId: string;
  user: string;
  userId: string;
  device: string;
  code: string;
}

/** Why a proposal could not be taken: it is not there, it expired, or someone took it first. */
export async function whyNotTaken(deps: ProposalDeps, id: string): Promise<RepairError> {
  const row = await loadProposal(deps.db, deps.serverId, id);
  if (!row) return new RepairError('REPAIR_PROPOSAL_NOT_FOUND', 'repair: there is no such proposal');
  const late = row.status === 'waiting' && row.expiresAt.getTime() <= deps.now();
  if (late || row.status === 'expired') return new RepairError('REPAIR_PROPOSAL_EXPIRED', 'repair: the proposal expired');
  return new RepairError('REPAIR_PROPOSAL_TAKEN', `repair: the proposal is ${row.status}`);
}

/**
 * The owner says yes. The order is the safety of the panel; do not change it:
 * lock, code, take the proposal with one statement, audit it, run the piece, settle.
 */
export async function approveProposal(deps: ProposalDeps, i: ApproveInput): Promise<ProposalView> {
  const who = { user: i.user, userId: i.userId, device: i.device };
  await checkCode(deps, who, i.proposalId, i.code);
  const taken = await takeProposal(deps.db, deps.serverId, i.proposalId, i.user, new Date(deps.now()));
  if (!taken) throw await whyNotTaken(deps, i.proposalId);
  const detail = { action: taken.kind, ...(taken.app === null ? {} : { app: taken.app }) };
  try {
    await auditStrict(deps, who, { event: 'repair.approved', target: taken.id, detail, result: 'pending' });
  } catch (err) {
    // Nothing ran, so the proposal goes back to waiting for another try.
    await finishProposal(deps.db, deps.serverId, taken.id, 'running', 'waiting');
    throw err;
  }
  let outcome: Outcome;
  try {
    outcome = await PIECES[taken.kind as RepairKind].execute(deps.pieces, { app: taken.app, appState: taken.appState });
  } catch (err) {
    deps.log.error({ err }, 'repairs: PIECE_THREW');
    outcome = 'gatekeeper';
  }
  return settle(deps, who, taken, outcome);
}
