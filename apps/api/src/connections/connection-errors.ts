export type ConnectionErrorCode =
  | 'CONNECTION_CODE_INVALID'
  | 'CONNECTION_CODE_USED'
  | 'CONNECTION_CODE_LOCKED'
  | 'CONNECTION_KEY_INVALID'
  | 'CONNECTION_NOT_FOUND'
  | 'CONNECTION_TEST_FAILED';

const STATUS: Record<ConnectionErrorCode, number> = {
  CONNECTION_CODE_INVALID: 401,
  CONNECTION_CODE_USED: 401,
  CONNECTION_CODE_LOCKED: 423,
  CONNECTION_KEY_INVALID: 400,
  CONNECTION_NOT_FOUND: 404,
  CONNECTION_TEST_FAILED: 502,
};

/** A refused connection request. `code` is the name the web shows; `status` is the HTTP answer. */
export class ConnectionError extends Error {
  override name = 'ConnectionError';
  readonly code: ConnectionErrorCode;
  readonly status: number;

  constructor(code: ConnectionErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
    this.status = STATUS[code];
  }
}
