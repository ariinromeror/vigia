import { z } from 'zod';
import { RepairError } from '../repair-errors.ts';
import { callSystemOp } from './system-call.ts';
import type { RepairPiece } from './types.ts';

const Plan = z.object({ images: z.array(z.object({ id: z.string() })), totalBytes: z.number() });
/** The first clean-up of a neglected server removes over a hundred images: it took more than 30 seconds. */
const FREE_SPACE_TIMEOUT_MS = 180_000;
const Done = z.object({ removed: z.number(), skipped: z.number(), freedBytes: z.number() });

/** Frees disk space by removing unused images. The estimate is saved with the proposal, before any yes. */
export const freeSpacePiece: RepairPiece = {
  kind: 'free-space',
  async prepare(deps) {
    const answer = await callSystemOp(deps, 'planFreeSpace', Plan);
    if (!answer.ok) {
      throw new RepairError('REPAIR_GATEKEEPER_UNAVAILABLE', `repair: free-space cannot be planned (${answer.code ?? answer.why})`);
    }
    if (answer.data.images.length === 0) throw new RepairError('REPAIR_NOTHING_TO_FREE', 'repair: there are no unused images to remove');
    return { appState: null, preview: { bytes: answer.data.totalBytes, images: answer.data.images.length } };
  },
  async execute(deps) {
    const answer = await callSystemOp(deps, 'freeSpace', Done, FREE_SPACE_TIMEOUT_MS);
    if (answer.ok) return null;
    if (answer.code === 'GK_FREE_SPACE_UNSAFE') return 'free-space-unsafe';
    return answer.why === 'timeout' ? 'timeout' : 'gatekeeper';
  },
};
