export type ProblemsErrorCode = 'EVENTS_STORE_FAILED';

export class ProblemsError extends Error {
  override name = 'ProblemsError';
  readonly code: ProblemsErrorCode;

  constructor(code: ProblemsErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
  }
}
