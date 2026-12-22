import { raiseAlert, repairProposals } from '@vigia/db';
import { PROPOSAL_TTL_MS, REPAIRER_ACTOR } from '@vigia/shared';
import type { ProposalView, ProposeInput } from '@vigia/shared';
import { eq } from 'drizzle-orm';
import { safeAudit } from '../../audit/audit-request.ts';
import { PIECES } from '../kinds/index.ts';
import { RepairError } from '../repair-errors.ts';
import { moveRepair } from '../repair-store.ts';
import { getRepair } from '../repair-views.ts';
import type { ProposeDeps } from './proposal-deps.ts';
import { getProposal, insertProposal } from './proposal-store.ts';

/**
 * Claude asks to do something to the server. Only from `in-progress`; the piece checks it first,
 * then it waits for the owner's yes. Nothing is changed on the server here.
 */
export async function proposeRepair(deps: ProposeDeps, repairId: string, input: ProposeInput): Promise<ProposalView> {
  const { db, serverId } = deps;
  const at = new Date(deps.now());
  const repair = await getRepair(db, serverId, repairId);
  if (!repair) throw new RepairError('REPAIR_NOT_FOUND', 'repair: it does not exist');
  if (repair.state !== 'in-progress') {
    throw new RepairError('REPAIR_BAD_MOVE', `repair: a proposal needs in-progress, it is ${repair.state}`);
  }
  const prepared = await PIECES[input.kind].prepare(deps.pieces, input);
  const saved = await insertProposal(db, {
    serverId,
    repairId,
    kind: input.kind,
    app: 'app' in input ? input.app : null,
    reason: input.reason,
    appState: prepared.appState,
    preview: prepared.preview,
    status: 'waiting',
    createdAt: at,
    expiresAt: new Date(at.getTime() + PROPOSAL_TTL_MS),
  });
  try {
    await moveRepair(db, serverId, repairId, 'waiting', at, { actor: REPAIRER_ACTOR });
  } catch (err) {
    // Someone moved the repair between our look and our move: the proposal has no repair to wait for.
    await db.delete(repairProposals).where(eq(repairProposals.id, saved.id));
    throw err;
  }
  await safeAudit(
    { db, serverId, now: deps.now, log: deps.log },
    {
      actor: REPAIRER_ACTOR,
      device: null,
      event: 'repair.proposed',
      target: saved.id,
      detail: { action: input.kind, ...('app' in input ? { app: input.app } : {}) },
      result: 'ok',
    },
  );
  await raiseAlert(
    db,
    serverId,
    { rule: 'repair-proposed', subject: saved.id, app: 'app' in input ? input.app : null, vars: {}, url: '/repairs' },
    at,
  ).catch((err: unknown) => {
    deps.log.error({ err }, 'repairs: PROPOSAL_ALERT_FAILED');
  });
  const view = await getProposal(db, serverId, saved.id);
  if (!view) throw new RepairError('REPAIR_PROPOSAL_NOT_FOUND', 'repair: the proposal vanished');
  return view;
}
