import { InstallerError, type InstallerErrorCode } from './errors.ts';

/** One JSON line on stdout. It never carries anything that was in the request, except its id. */
export type Answer =
  | { ok: true; requestId: string }
  | { ok: false; error: InstallerErrorCode; triesLeft?: number; lockedUntil?: string };

export function refusal(error: unknown): Answer {
  if (!(error instanceof InstallerError)) return { ok: false, error: 'UNEXPECTED' };
  return { ok: false, error: error.code, ...error.extra };
}

export function answerLine(answer: Answer): string {
  return `${JSON.stringify(answer)}\n`;
}
