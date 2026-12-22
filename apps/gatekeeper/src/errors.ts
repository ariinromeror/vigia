export type GatekeeperErrorCode =
  | 'GK_HOST_READ'
  | 'GK_HOST_FACTS_UNAVAILABLE'
  | 'GK_CONFIG'
  | 'GK_SOURCE'
  | 'GK_NOT_FOUND'
  | 'GK_BODY_TOO_LARGE'
  | 'GK_UNSIGNED'
  | 'GK_UNKNOWN_OP'
  | 'GK_BAD_BODY'
  | 'GK_NOT_MANAGEABLE'
  | 'GK_DOCKER'
  | 'GK_REPORT_FAILED'
  | 'GK_APP_NOT_FOUND'
  | 'GK_JOURNAL_UNAVAILABLE'
  | 'GK_LOG_FOLLOW_FAILED'
  | 'GK_EVENTS_DROPPED'
  | 'GK_BACKUP_NOW'
  | 'GK_FREE_SPACE_UNSAFE'
  | 'GK_INTERNAL';

/** Named error of the gatekeeper: `code` says what happened, `message` says which part failed. */
export class GatekeeperError extends Error {
  readonly code: GatekeeperErrorCode;

  constructor(code: GatekeeperErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'GatekeeperError';
    this.code = code;
  }
}
