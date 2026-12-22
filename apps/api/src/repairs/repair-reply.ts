import type { FastifyReply } from 'fastify';
import { ActionError } from '../actions/action-errors.ts';
import { RepairError } from './repair-errors.ts';

/** Answers a refused repair or code check with its own name (and the reason, when it has one). Anything else is rethrown. */
export function replyRefusal(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof RepairError) return reply.code(err.status).send({ error: err.code, ...err.extra });
  if (err instanceof ActionError) return reply.code(err.status).send({ error: err.code });
  throw err;
}
