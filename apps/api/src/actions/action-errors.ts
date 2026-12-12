export type ActionErrorCode =
  | 'ACTION_CODE_INVALID'
  | 'ACTION_CODE_USED'
  | 'ACTION_CODE_LOCKED'
  | 'ACTION_NOT_ALLOWED'
  | 'ACTION_FAILED'
  | 'AUDIT_WRITE_FAILED';

const STATUS: Record<ActionErrorCode, number> = {
  ACTION_CODE_INVALID: 401,
  ACTION_CODE_USED: 401,
  ACTION_CODE_LOCKED: 423,
  ACTION_NOT_ALLOWED: 403,
  ACTION_FAILED: 502,
  AUDIT_WRITE_FAILED: 503,
};

/** A refused or failed action. `code` is the name the web shows; `status` is the HTTP answer. */
export class ActionError extends Error {
  override name = 'ActionError';
  readonly code: ActionErrorCode;
  readonly status: number;

  constructor(code: ActionErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
    this.status = STATUS[code];
  }
}
