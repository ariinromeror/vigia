import { z } from 'zod';
import { AiError } from './ai-error.ts';
import type { Explanation } from './ai-types.ts';

export const MAX_LEVEL_CHARS = 1500;

const level = z
  .string()
  .transform((s) => s.trim())
  .pipe(z.string().min(1));

const ExplanationSchema = z.object({
  simple: level,
  technical: level,
  confidence: z.enum(['low', 'medium', 'high']),
});

/** Takes the first «{» to the last «}», so a code fence or a sentence around the JSON is ignored. */
function extractJson(raw: string): unknown {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) throw new AiError('AI_BAD_OUTPUT', 'answer has no JSON object');
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch (cause) {
    throw new AiError('AI_BAD_OUTPUT', 'answer is not valid JSON', { cause });
  }
}

export function clip(text: string): string {
  return text.slice(0, MAX_LEVEL_CHARS);
}

/** Checks the model answer with Zod and cuts each level; anything else is AI_BAD_OUTPUT. */
export function parseExplanation(raw: string): Explanation {
  const parsed = ExplanationSchema.safeParse(extractJson(raw));
  if (!parsed.success) {
    throw new AiError('AI_BAD_OUTPUT', 'answer does not match {simple, technical, confidence}');
  }
  const { simple, technical, confidence } = parsed.data;
  return { simple: clip(simple), technical: clip(technical), confidence };
}
