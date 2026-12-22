import { AppInfo } from '@vigia/shared';
import { buildActionKit } from '../../../test/actions-kit.ts';
import type { ActionKit } from '../../../test/actions-kit.ts';
import type { FakeHandler } from '../../gatekeeper-client/fake-gatekeeper.ts';
import { insertProblemWithEvent } from '../../noise/noise-fixtures.ts';
import { moveRepair, openRepair } from '../repair-store.ts';
import type { ProposalDeps } from './proposal-deps.ts';

export const appInfo = (name: string, over: Partial<AppInfo> = {}): AppInfo =>
  AppInfo.parse({
    name, image: 'x', state: 'running', health: 'none', manageable: true,
    restartCount: 0, startedAt: null, cpuPct: null, memBytes: null, ...over,
  });

export interface ProposalKit extends ActionKit {
  proposalDeps: ProposalDeps;
  /** The apps the panel sees right now; change it to make a proposal stale. */
  apps: { list: AppInfo[] };
  repairId: string;
  problemId: string;
}

/** A database, a fake gatekeeper and a repair of an open problem in `in-progress`. */
export async function buildProposalKit(handler?: FakeHandler): Promise<ProposalKit> {
  const kit = await buildActionKit(handler);
  const apps = { list: [appInfo('shop')] };
  const problemId = await insertProblemWithEvent(kit.db, kit.serverId);
  const at = () => new Date(kit.clock.now);
  const { repair } = await openRepair(kit.db, kit.serverId, problemId, 'repairer', at());
  await moveRepair(kit.db, kit.serverId, repair.id, 'in-progress', at());
  const proposalDeps: ProposalDeps = {
    db: kit.db,
    serverId: kit.serverId,
    masterKey: kit.deps.masterKey,
    pieces: { gatekeeper: kit.deps.gatekeeper, listApps: () => Promise.resolve(apps.list) },
    lock: kit.deps.lock,
    now: kit.deps.now,
    log: kit.deps.log,
  };
  return { ...kit, proposalDeps, apps, repairId: repair.id, problemId };
}
