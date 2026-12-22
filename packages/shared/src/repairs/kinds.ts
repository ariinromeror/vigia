import { z } from 'zod';
import { AppNameSchema } from '../gatekeeper-ops.ts';
import { RepairFailReason } from './states.ts';

/** The closed list of repairs the server can do. Anything else is not a repair. */
export const RepairKind = z.enum(['restart', 'stop', 'start', 'backup', 'free-space']);
export type RepairKind = z.infer<typeof RepairKind>;

/** The kinds that act on one app. */
export const APP_REPAIR_KINDS = ['restart', 'stop', 'start'] as const;

export const ProposalStatus = z.enum(['waiting', 'running', 'done', 'failed', 'rejected', 'expired', 'stale']);
export type ProposalStatus = z.infer<typeof ProposalStatus>;

export const PROPOSAL_TTL_MS = 24 * 3600_000;
export const PROPOSAL_REASON_MAX = 1000;

/** Text with no control characters except line breaks. */
const text = (min: number, max: number) =>
  z
    .string()
    .min(min)
    .max(max)
    .regex(/^(?:\n|\P{Cc})*$/u);

/** What Claude may propose: a kind of the closed list, with the app only where it makes sense. */
export const ProposeInput = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.enum(APP_REPAIR_KINDS), app: AppNameSchema, reason: text(1, PROPOSAL_REASON_MAX) }),
  z.strictObject({ kind: z.literal('backup'), reason: text(1, PROPOSAL_REASON_MAX) }),
  z.strictObject({ kind: z.literal('free-space'), reason: text(1, PROPOSAL_REASON_MAX) }),
]);
export type ProposeInput = z.infer<typeof ProposeInput>;

export const ProposalView = z.object({
  id: z.uuid(),
  repairId: z.uuid(),
  problemId: z.uuid(),
  problemTitle: z.string(),
  kind: RepairKind,
  app: z.string().nullable(),
  reason: z.string(),
  status: ProposalStatus,
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  preview: z.object({ bytes: z.number(), images: z.number() }).nullable(),
  resultReason: z.string().nullable(),
});
export type ProposalView = z.infer<typeof ProposalView>;

/** Why a proposal did not run: a repair failure, or the app changed since it was proposed. */
export const ProposalResultReason = z.union([RepairFailReason, z.literal('stale')]);
export type ProposalResultReason = z.infer<typeof ProposalResultReason>;
