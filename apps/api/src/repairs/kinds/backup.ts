import { z } from 'zod';
import { callSystemOp } from './system-call.ts';
import type { RepairPiece } from './types.ts';

const Started = z.object({ result: z.enum(['started', 'busy']) });

/** Repeats the backup now. It is not about an app and has nothing to estimate. */
export const backupPiece: RepairPiece = {
  kind: 'backup',
  prepare: () => Promise.resolve({ appState: null, preview: null }),
  async execute(deps) {
    const answer = await callSystemOp(deps, 'runBackupNow', Started);
    if (!answer.ok) return answer.why === 'timeout' ? 'timeout' : 'gatekeeper';
    // A backup already running is not a second one to start: the repair fails with a reason that says so.
    return answer.data.result === 'busy' ? 'backup-busy' : null;
  },
};
