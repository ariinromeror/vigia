import type { CheckStatus } from '@vigia/shared';

/** Entering down opens a period, leaving down closes it; asleep is not an outage. */
export function detectCheckTransition(prev: CheckStatus | null, next: CheckStatus): 'opened' | 'closed' | null {
  if (prev !== 'down' && next === 'down') return 'opened';
  if (prev === 'down' && next !== 'down') return 'closed';
  return null;
}
