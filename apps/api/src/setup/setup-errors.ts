import type { FastifyReply } from 'fastify';

const STATUS = {
  SETUP_NOT_PRIVATE: 403,
  SETUP_CODE_INVALID: 401,
  SETUP_CODE_EXPIRED: 410,
  SETUP_CODE_BURNED: 423,
  SETUP_LOCKED: 401,
  SETUP_ALREADY_DONE: 409,
  SETUP_TOTP_INVALID: 400,
  SETUP_USER_MISSING: 409,
} as const;

export type SetupErrorCode = keyof typeof STATUS;

export function sendSetupError(reply: FastifyReply, code: SetupErrorCode): FastifyReply {
  return reply.code(STATUS[code]).send({ error: code });
}
