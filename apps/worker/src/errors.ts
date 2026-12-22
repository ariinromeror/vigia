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

export type ScheduledJobErrorCode = 'EXPIRY_CHECK_FAILED' | 'TRENDS_FAILED' | 'BACKUP_WATCH_FAILED' | 'REPAIR_WATCH_FAILED' | 'PROPOSAL_EXPIRY_FAILED';

/** A scheduled job (expiry, trends, backup watch or repair watch) failed; code says which one. Logged by the job, never thrown out of it. */
export class ScheduledJobError extends Error {
  override name = 'ScheduledJobError';
  readonly code: ScheduledJobErrorCode;

  constructor(code: ScheduledJobErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}
