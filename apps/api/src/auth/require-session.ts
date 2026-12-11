import type { FastifyReply, FastifyRequest } from 'fastify';

/** preHandler: answers 401 AUTH_REQUIRED when the request has no valid session. */
export async function requireSession(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!request.session) await reply.code(401).send({ error: 'AUTH_REQUIRED' });
}
