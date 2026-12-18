export type NoiseErrorCode =
  | 'NOISE_INVALID'
  | 'NOISE_NOT_FOUND'
  | 'NOISE_WRONG_STATUS'
  | 'NOISE_CODE_INVALID'
  | 'NOISE_CODE_USED'
  | 'NOISE_CODE_LOCKED'
  | 'NOISE_STORE_FAILED';

const STATUS: Record<NoiseErrorCode, number> = {
  NOISE_INVALID: 400,
  NOISE_NOT_FOUND: 404,
  NOISE_WRONG_STATUS: 409,
  NOISE_CODE_INVALID: 401,
  NOISE_CODE_USED: 401,
  NOISE_CODE_LOCKED: 423,
  NOISE_STORE_FAILED: 500,
};

/** A refused noise-rule request. `code` is the name the web shows; `status` is the HTTP answer. */
export class NoiseError extends Error {
  override name = 'NoiseError';
  readonly code: NoiseErrorCode;
  readonly status: number;

  constructor(code: NoiseErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
    this.status = STATUS[code];
  }
}
