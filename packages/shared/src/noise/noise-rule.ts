import { z } from 'zod';
import { EventSource } from '../events.ts';
import { globMatch } from './glob-match.ts';
import { headline } from './headline.ts';
import type { MatchableEvent } from './never-mute.ts';

export const NOISE_LIMITS = { subject: 200, pattern: 200, reason: 300, batch: 50 } as const;

export const NoiseRuleStatus = z.enum(['proposed', 'active', 'removed', 'rejected']);
export type NoiseRuleStatus = z.infer<typeof NoiseRuleStatus>;

/** One line of text with no control characters (no line breaks, no tabs). */
const noiseText = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}]*$/u);

export const NoiseRuleInput = z.strictObject({
  source: EventSource,
  subject: noiseText(NOISE_LIMITS.subject),
  pattern: noiseText(NOISE_LIMITS.pattern),
  reason: noiseText(NOISE_LIMITS.reason),
});
export type NoiseRuleInput = z.infer<typeof NoiseRuleInput>;

export const NoiseRuleView = NoiseRuleInput.extend({
  id: z.uuid(),
  status: NoiseRuleStatus,
  proposedBy: z.string(),
  createdAt: z.iso.datetime(),
  approvedAt: z.iso.datetime().nullable(),
  mutedCount: z.number().int().nonnegative(),
  lastMutedAt: z.iso.datetime().nullable(),
  /** Open problems muted by this rule now. */
  problems: z.number().int().nonnegative(),
});
export type NoiseRuleView = z.infer<typeof NoiseRuleView>;

export const NoiseApproveInput = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(NOISE_LIMITS.batch),
  code: z.string().regex(/^\d{6}$/),
});
export type NoiseApproveInput = z.infer<typeof NoiseApproveInput>;

/** What a rule names: the app of a container event, the unit of a journal event, nothing for any other source. */
function subjectOf(event: MatchableEvent): string | null {
  switch (event.source) {
    case 'container':
      return event.app;
    case 'journal':
      return event.unit;
    default:
      return null;
  }
}

/**
 * Same source, exact subject (app for containers, unit for the journal) and the pattern on headline(message).
 * Ignores the never-mute list: callers check canBeMuted first.
 */
export function ruleMatches(
  rule: Pick<NoiseRuleInput, 'source' | 'subject' | 'pattern'>,
  event: MatchableEvent,
): boolean {
  if (rule.source !== event.source) return false;
  const subject = subjectOf(event);
  if (subject === null || subject !== rule.subject) return false;
  return globMatch(rule.pattern, headline(event.message));
}
