import { z } from 'zod';
import { NOISE_LIMITS, NoiseRuleInput } from '../noise/noise-rule.ts';

/** Text with no control characters except line breaks. */
const longText = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^(?:\n|\P{Cc})*$/u);

export const REPAIRER_NOTE_MAX = 4000;
export const REPAIRER_SUMMARY_MAX = 2000;

export const RepairerNoteBody = z.strictObject({ text: longText(REPAIRER_NOTE_MAX) });
export const RepairerAppliedBody = z.strictObject({ summary: longText(REPAIRER_SUMMARY_MAX) });
export const RepairerRulesBody = z.strictObject({ rules: z.array(NoiseRuleInput).min(1).max(NOISE_LIMITS.batch) });
