import { z } from 'zod';

/** The scoreboard looks at this many days back. */
export const SCOREBOARD_DAYS = 30;

/** Real problems found, repairs that got to `repaired` and how long they took, in the last 30 days. */
export const Scoreboard = z.object({
  found: z.number().int().nonnegative(),
  repaired: z.number().int().nonnegative(),
  /** Mean of `applied_at − problem_opened_at`, in milliseconds; null while nothing is repaired. */
  meanMs: z.number().nonnegative().nullable(),
});
export type Scoreboard = z.infer<typeof Scoreboard>;
