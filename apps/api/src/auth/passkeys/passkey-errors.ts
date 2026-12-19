import type { FastifyReply } from 'fastify';
import { SecurityCodeError } from '../confirm-security-code.ts';

export type PasskeyErrorCode =
  | 'PASSKEY_INVALID'
  | 'PASSKEY_NOT_SAVED'
  | 'PASSKEY_REJECTED'
  | 'PASSKEY_UNKNOWN'
  | 'PASSKEY_NOT_FOUND'
  | 'PASSKEY_EXISTS';

const STATUS: Record<PasskeyErrorCode, number> = {
  PASSKEY_INVALID: 400,
  PASSKEY_NOT_SAVED: 400,
  PASSKEY_REJECTED: 401,
  PASSKEY_UNKNOWN: 401,
  PASSKEY_NOT_FOUND: 404,
  PASSKEY_EXISTS: 409,
};

/** A refused passkey request. `code` is the name the web shows; `status` is the HTTP answer. */
export class PasskeyError extends Error {
  override name = 'PasskeyError';
  readonly code: PasskeyErrorCode;
  readonly status: number;

  constructor(code: PasskeyErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
    this.status = STATUS[code];
  }
}

/** Answers a refused request with its name; anything else is a real fault and goes on. */
export function sendPasskeyError(err: unknown, reply: FastifyReply): FastifyReply {
  if (err instanceof PasskeyError || err instanceof SecurityCodeError) {
    return reply.code(err.status).send({ error: err.code });
  }
  throw err;
}
