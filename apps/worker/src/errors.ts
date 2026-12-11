export type CheckErrorCode = 'check_store_failed' | 'check_probe_failed';

/** A web check could not be run or stored; code says which part failed. */
export class CheckError extends Error {
  override name = 'CheckError';
  readonly code: CheckErrorCode;

  constructor(code: CheckErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}
