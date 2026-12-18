import { z } from 'zod';
import { EventSource, EventKind } from './events.ts';

export const ProblemStatus = z.enum(['open', 'resolved', 'ignored']);
export type ProblemStatus = z.infer<typeof ProblemStatus>;

export const PROBLEM_SCOPES = ['real', 'test', 'startup', 'muted'] as const;
export const ProblemScope = z.enum(PROBLEM_SCOPES);
export type ProblemScope = z.infer<typeof ProblemScope>;

/** One scope per problem, in this order: test, muted, startup, real. */
export function scopeOf(flags: {
  isTest: boolean;
  mutedBy: string | null;
  startupOnly: boolean;
}): ProblemScope {
  if (flags.isTest) return 'test';
  if (flags.mutedBy !== null) return 'muted';
  return flags.startupOnly ? 'startup' : 'real';
}

export const ProblemSummary = z.object({
  id: z.uuid(),
  source: EventSource,
  kind: EventKind,
  title: z.string(),
  subject: z.string().nullable(),
  apps: z.array(z.string()),
  status: ProblemStatus,
  scope: ProblemScope.default('real'),
  count: z.number().int().nonnegative(),
  firstSeen: z.iso.datetime(),
  lastSeen: z.iso.datetime(),
});
export type ProblemSummary = z.infer<typeof ProblemSummary>;

export const ProblemDetail = ProblemSummary.extend({
  sample: z.string(),
  resolvedAt: z.iso.datetime().nullable(),
  reopenedAt: z.iso.datetime().nullable(),
  reopenCount: z.number().int().nonnegative(),
  hasNote: z.boolean(),
  /** Why a noise rule mutes it; null when none does. */
  mutedReason: z.string().nullable().default(null),
});
export type ProblemDetail = z.infer<typeof ProblemDetail>;

export const ProblemOccurrence = z.object({
  at: z.iso.datetime(),
  message: z.string(),
  app: z.string().nullable(),
});
export type ProblemOccurrence = z.infer<typeof ProblemOccurrence>;

export const ProblemListQuery = z.object({
  q: z.string().max(100).optional(),
  app: z.string().optional(),
  source: EventSource.optional(),
  status: ProblemStatus.optional(),
  scope: ProblemScope.default('real'),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export type ProblemListQuery = z.infer<typeof ProblemListQuery>;

export const ProblemStatusInput = z.object({ status: ProblemStatus });
export type ProblemStatusInput = z.infer<typeof ProblemStatusInput>;

export const NoteInput = z.object({ body: z.string().trim().min(1).max(4000) });
export type NoteInput = z.infer<typeof NoteInput>;

export const ProblemNote = z.object({ body: z.string(), updatedAt: z.iso.datetime() });
export type ProblemNote = z.infer<typeof ProblemNote>;
