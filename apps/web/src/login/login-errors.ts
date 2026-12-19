import { ApiRequestError } from '../api/api-fetch.ts';

export type LoginFailure =
  | { kind: 'invalid' }
  | { kind: 'locked'; minutes: number }
  | { kind: 'rate-limited' }
  | { kind: 'passkey' }
  | { kind: 'passkey-unknown' }
  | { kind: 'generic' };

/** Turns whatever the login call threw into one of the cases the page knows how to explain. */
export function toLoginFailure(error: unknown): LoginFailure {
  if (!(error instanceof ApiRequestError)) return { kind: 'generic' };
  if (error.status === 401) return { kind: 'invalid' };
  if (error.code === 'locked') {
    return {
      kind: 'locked',
      minutes: Math.max(1, Math.ceil((error.retryAfterSeconds ?? 60) / 60)),
    };
  }
  if (error.code === 'rate_limited') return { kind: 'rate-limited' };
  return { kind: 'generic' };
}
