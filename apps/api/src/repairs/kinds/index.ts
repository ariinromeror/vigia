import type { RepairKind } from '@vigia/shared';
import { appActionPiece } from './app-action.ts';
import { backupPiece } from './backup.ts';
import { freeSpacePiece } from './free-space.ts';
import type { RepairPiece } from './types.ts';

export type { PieceDeps, Prepared, RepairPiece } from './types.ts';

/** One piece for each kind of the closed list. A kind that is not here cannot be proposed. */
export const PIECES: Record<RepairKind, RepairPiece> = {
  restart: appActionPiece('restart'),
  stop: appActionPiece('stop'),
  start: appActionPiece('start'),
  backup: backupPiece,
  'free-space': freeSpacePiece,
};
