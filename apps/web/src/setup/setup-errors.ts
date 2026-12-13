import { ApiRequestError } from '../api/api-fetch.ts';

const KNOWN = [
  'SETUP_NOT_PRIVATE',
  'SETUP_CODE_INVALID',
  'SETUP_CODE_EXPIRED',
  'SETUP_CODE_BURNED',
  'SETUP_LOCKED',
  'SETUP_ALREADY_DONE',
  'SETUP_TOTP_INVALID',
  'SETUP_USER_MISSING',
  'HEARTBEAT_URL_INVALID',
] as const;

export function errorCode(error: unknown): string | undefined {
  return error instanceof ApiRequestError ? error.code : undefined;
}

/** Translation key of the sentence for a failed request; unknown failures get the generic one. */
export function setupErrorKey(error: unknown): string {
  const code = errorCode(error);
  if (code === 'network_error') return 'setup.errors.network';
  const known = KNOWN.find((name) => name === code);
  return known ? `setup.errors.${known}` : 'setup.errors.generic';
}

/** The wizard session ended (30 minutes) or never existed: the person must enter a code again. */
export function isLocked(error: unknown): boolean {
  return errorCode(error) === 'SETUP_LOCKED';
}
