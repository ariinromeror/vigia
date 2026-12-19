import { ApiRequestError } from '../api/api-fetch.ts';

export type PasskeyFailure = 'cancelled' | 'exists' | 'unknown-key' | 'rate-limited' | 'generic';

/** Turns whatever the device or the server threw into one of the cases the screens explain. */
export function toPasskeyFailure(error: unknown): PasskeyFailure {
  if (error instanceof ApiRequestError) {
    if (error.code === 'PASSKEY_EXISTS') return 'exists';
    if (error.code === 'PASSKEY_UNKNOWN') return 'unknown-key';
    if (error.code === 'rate_limited') return 'rate-limited';
    return 'generic';
  }
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    if (code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') return 'exists';
    if (error.name === 'NotAllowedError' || error.name === 'AbortError') return 'cancelled';
  }
  return 'generic';
}
