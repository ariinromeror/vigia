import { isPanelContainer } from '@vigia/shared';
import type { AppAction, AppInfo } from '@vigia/shared';
import { callActionOp } from '../../actions/gatekeeper-step.ts';
import { RepairError } from '../repair-errors.ts';
import type { PieceDeps, RepairPiece } from './types.ts';

async function find(deps: PieceDeps, name: string): Promise<AppInfo | undefined> {
  return (await deps.listApps()).find((a) => a.name === name);
}

/** The piece for restart, stop and start: the same checks, a different gatekeeper operation. */
export function appActionPiece(kind: AppAction): RepairPiece {
  return {
    kind,
    async prepare(deps, input) {
      if (input.kind !== kind) throw new RepairError('REPAIR_NOT_ALLOWED', `repair: ${input.kind} is not ${kind}`);
      if (isPanelContainer(input.app)) throw new RepairError('REPAIR_NOT_ALLOWED', `repair: ${input.app} belongs to the panel`);
      const found = await find(deps, input.app);
      if (!found) throw new RepairError('REPAIR_APP_NOT_FOUND', `repair: there is no app ${input.app}`);
      if (!found.manageable) throw new RepairError('REPAIR_NOT_ALLOWED', `repair: ${input.app} is not manageable`);
      return { appState: found.state, preview: null };
    },
    async execute(deps, p) {
      if (p.app === null || isPanelContainer(p.app)) return 'not-manageable';
      const found = await find(deps, p.app);
      // The app is not as it was when Claude looked: the proposal no longer describes what would happen.
      if (!found || found.state !== p.appState) return 'stale';
      const failure = await callActionOp(deps.gatekeeper, p.app, kind);
      return failure ? failure.reason : null;
    },
  };
}
