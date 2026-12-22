import { z } from 'zod';

export const RepairState = z.enum(['to-repair', 'in-progress', 'waiting', 'watching', 'repaired', 'failed']);
export type RepairState = z.infer<typeof RepairState>;

/** States that block another repair of the same problem. */
export const ACTIVE_REPAIR_STATES: readonly RepairState[] = ['to-repair', 'in-progress', 'waiting', 'watching'];

const ALLOWED: Record<RepairState, readonly RepairState[]> = {
  'to-repair': ['in-progress'],
  'in-progress': ['waiting', 'watching'],
  waiting: ['in-progress', 'watching', 'failed'],
  watching: ['repaired', 'failed'],
  repaired: [],
  failed: [],
};

/** The only moves a repair may make; a failed repair is never reopened. */
export function canMove(from: RepairState, to: RepairState): boolean {
  return ALLOWED[from].includes(to);
}

export const RepairFailReason = z.enum([
  'came-back',
  'timeout',
  'not-manageable',
  'gatekeeper',
  'backup-busy',
  'free-space-unsafe',
]);
export type RepairFailReason = z.infer<typeof RepairFailReason>;

export const REPAIR_WATCH_DAYS = 7;
export const REPAIR_HISTORY_DAYS = 365;

export const RepairOrigin = z.enum(['panel', 'repairer']);
export type RepairOrigin = z.infer<typeof RepairOrigin>;

export const RepairView = z.object({
  id: z.uuid(),
  problemId: z.uuid(),
  problemTitle: z.string(),
  app: z.string().nullable(),
  state: RepairState,
  origin: RepairOrigin,
  createdAt: z.iso.datetime(),
  appliedAt: z.iso.datetime().nullable(),
  closedAt: z.iso.datetime().nullable(),
  summary: z.string().nullable(),
  failReason: RepairFailReason.nullable(),
  lastNote: z.string().nullable(),
});
export type RepairView = z.infer<typeof RepairView>;
