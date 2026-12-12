import type { FastifyReply } from 'fastify';

export type IngestErrorCode = 'INGEST_SOURCE' | 'INGEST_SIGNATURE' | 'INGEST_INVALID';

const STATUS: Record<IngestErrorCode, number> = {
  INGEST_SOURCE: 403,
  INGEST_SIGNATURE: 401,
  INGEST_INVALID: 400,
};

export class IngestError extends Error {
  override name = 'IngestError';
  readonly code: IngestErrorCode;
  /** Short machine reason, safe to return (never secrets or request data). */
  readonly reason: string | undefined;

  constructor(code: IngestErrorCode, message: string, reason?: string) {
    super(message);
    this.code = code;
    this.reason = reason;
  }

  get statusCode(): number {
    return STATUS[this.code];
  }
}

export function sendIngestError(reply: FastifyReply, err: IngestError): FastifyReply {
  const body =
    err.reason === undefined ? { error: err.code } : { error: err.code, reason: err.reason };
  return reply.code(err.statusCode).send(body);
}
