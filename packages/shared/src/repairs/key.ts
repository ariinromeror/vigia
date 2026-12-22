import { z } from 'zod';

/** A repairer key as the settings screen sees it. Never the key itself and never its hash. */
export const RepairerKeyView = z.object({
  id: z.uuid(),
  prefix: z.string(),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime().nullable(),
  revokedAt: z.iso.datetime().nullable(),
});
export type RepairerKeyView = z.infer<typeof RepairerKeyView>;

/** Answer of the one call that shows the key. It is never sent again. */
export const RepairerKeyCreated = z.object({
  id: z.uuid(),
  key: z.string(),
  prefix: z.string(),
});
export type RepairerKeyCreated = z.infer<typeof RepairerKeyCreated>;

export const RepairerKeyCreateBody = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();
export type RepairerKeyCreateBody = z.infer<typeof RepairerKeyCreateBody>;
