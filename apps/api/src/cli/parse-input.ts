import type { z } from 'zod';
import { NoiseError } from '../noise/noise-errors.ts';

/** Parses the JSON a command read; a refusal names the fields that are wrong, never their values. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  const where = [...new Set(parsed.error.issues.map((i) => i.path.join('.') || '(input)'))].join(', ');
  throw new NoiseError('NOISE_INVALID', `the input is not valid at: ${where}`);
}
