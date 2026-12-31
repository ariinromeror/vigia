export const INSTALLER_ERRORS = [
  'REQUEST_TOO_LARGE',
  'REQUEST_NOT_JSON',
  'REQUEST_INVALID',
  'CONF_INVALID',
  'CODE_NOT_ENROLLED',
  'CODE_STATE_UNREADABLE',
  'CODE_LOCKED',
  'CODE_WRONG',
  'FIREWALL_RULES_MISSING',
  'PROGRAMS_DISK_MISSING',
  'DISK_FULL',
  'OWNER_NOT_ALLOWED',
  'REGISTRY_UNAVAILABLE',
  'ATTESTATION_MISSING',
  'ATTESTATION_ROOT_UNAVAILABLE',
  'ATTESTATION_INVALID',
  'ATTESTATION_WRONG_SUBJECT',
  'ATTESTATION_WRONG_OWNER',
  'ATTESTATION_WRONG_REPOSITORY',
  'ATTESTATION_WRONG_WORKFLOW',
  'ATTESTATION_WRONG_REF',
  'ATTESTATION_WRONG_RUNNER',
  'ATTESTATION_WRONG_TRIGGER',
  'NOT_READY',
  'UNEXPECTED',
] as const;
export type InstallerErrorCode = (typeof INSTALLER_ERRORS)[number];

export interface ErrorExtra {
  triesLeft?: number;
  lockedUntil?: string;
}

/** A named refusal. The code and the extra are the only things the caller gets to hear. */
export class InstallerError extends Error {
  override name = 'InstallerError';
  readonly code: InstallerErrorCode;
  readonly extra: ErrorExtra;

  constructor(code: InstallerErrorCode, extra: ErrorExtra = {}) {
    super(code);
    this.code = code;
    this.extra = extra;
  }
}
