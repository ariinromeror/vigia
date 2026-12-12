import type { FastifyError, FastifyInstance } from 'fastify';

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError & { retryAfterSeconds?: number; error?: string }, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status === 429) {
      return reply.code(429).send({
        // A route may name its own limit error (ACTION_RATE_LIMITED); the rest say rate_limited.
        error: error.error ?? 'rate_limited',
        retryAfterSeconds: error.retryAfterSeconds ?? 60,
      });
    }
    if (status >= 400 && status < 500) return reply.code(status).send({ error: 'bad_request' });
    request.log.error({ err: error }, 'server: unhandled error');
    return reply.code(500).send({ error: 'internal' });
  });
}
