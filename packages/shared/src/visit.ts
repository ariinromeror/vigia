import { z } from 'zod';

/** One hour or more without activity starts a new visit. */
export const VISIT_GAP_MS = 3_600_000;

const count = z.number().int().nonnegative();

/** What happened between the last activity and the start of the current visit. */
export const VisitRecap = z.object({
  from: z.iso.datetime(),
  to: z.iso.datetime(),
  downs: count,
  outages: count,
  problems: count,
  backupsOk: count,
  backupsLocal: count,
  backupsFailed: count,
  /** Repairs that got to `repaired` in the gap. */
  repaired: count,
  /** Repairs that failed in the gap because the problem came back. */
  cameBack: count,
});
export type VisitRecap = z.infer<typeof VisitRecap>;

export const VisitReply = z.object({ recap: VisitRecap.nullable() });
export type VisitReply = z.infer<typeof VisitReply>;
