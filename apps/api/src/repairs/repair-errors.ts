export type RepairErrorCode =
  | 'REPAIR_NOT_FOUND'
  | 'REPAIR_BAD_MOVE'
  | 'REPAIR_ACTIVE_EXISTS'
  | 'REPAIR_PROBLEM_NOT_FOUND'
  | 'REPAIR_TOO_MANY_NOTES'
  | 'REPAIR_NOT_ALLOWED'
  | 'REPAIR_APP_NOT_FOUND'
  | 'REPAIR_NOTHING_TO_FREE'
  | 'REPAIR_PROPOSAL_NOT_FOUND'
  | 'REPAIR_PROPOSAL_EXISTS'
  | 'REPAIR_PROPOSAL_EXPIRED'
  | 'REPAIR_PROPOSAL_TAKEN'
  | 'REPAIR_PROPOSAL_STALE'
  | 'REPAIR_FAILED'
  | 'REPAIR_GATEKEEPER_UNAVAILABLE';

const STATUS: Record<RepairErrorCode, number> = {
  REPAIR_NOT_FOUND: 404,
  REPAIR_BAD_MOVE: 409,
  REPAIR_ACTIVE_EXISTS: 409,
  REPAIR_PROBLEM_NOT_FOUND: 404,
  REPAIR_TOO_MANY_NOTES: 409,
  REPAIR_NOT_ALLOWED: 403,
  REPAIR_APP_NOT_FOUND: 404,
  REPAIR_NOTHING_TO_FREE: 409,
  REPAIR_PROPOSAL_NOT_FOUND: 404,
  REPAIR_PROPOSAL_EXISTS: 409,
  REPAIR_PROPOSAL_EXPIRED: 410,
  REPAIR_PROPOSAL_TAKEN: 409,
  REPAIR_PROPOSAL_STALE: 409,
  REPAIR_FAILED: 502,
  REPAIR_GATEKEEPER_UNAVAILABLE: 503,
};

/** A refused repair request. `code` is the name the web shows; `status` is the HTTP answer. */
export class RepairError extends Error {
  override name = 'RepairError';
  readonly code: RepairErrorCode;
  readonly status: number;
  /** Extra facts the answer carries (for REPAIR_FAILED, the reason). */
  readonly extra: Record<string, string>;

  constructor(code: RepairErrorCode, message: string, options?: ErrorOptions & { extra?: Record<string, string> }) {
    super(message, options);
    this.code = code;
    this.status = STATUS[code];
    this.extra = options?.extra ?? {};
  }
}
