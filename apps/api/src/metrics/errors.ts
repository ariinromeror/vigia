export type MetricsErrorCode = 'METRICS_WRITE_FAILED' | 'METRICS_QUERY_FAILED';

export class MetricsError extends Error {
  override name = 'MetricsError';
  readonly code: MetricsErrorCode;

  constructor(code: MetricsErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
  }
}
