import { z } from 'zod';

export const TimelineKind = z.enum([
  'app-down',
  'problem-new',
  'problem-reopened',
  'internet-outage',
  'ssh-login',
  'action',
  'maintenance',
]);
export type TimelineKind = z.infer<typeof TimelineKind>;

export const TimelineEvent = z.object({
  id: z.string(),
  at: z.iso.datetime(),
  endedAt: z.iso.datetime().nullable(),
  kind: TimelineKind,
  subject: z.string().nullable(),
  app: z.string().nullable(),
  problemId: z.string().nullable(),
  data: z.record(z.string(), z.union([z.string(), z.number()])),
});
export type TimelineEvent = z.infer<typeof TimelineEvent>;

const MAX_RANGE_MS = 366 * 24 * 3600 * 1000;

export const TimelineQuery = z
  .object({
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    kind: z.array(TimelineKind).optional(),
    app: z.string().optional(),
    q: z.string().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(500).default(200),
  })
  .refine((v) => !v.from || !v.to || Date.parse(v.to) - Date.parse(v.from) <= MAX_RANGE_MS, {
    error: 'range must be 366 days or less',
  });
export type TimelineQuery = z.infer<typeof TimelineQuery>;
