import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import type { LatestStore } from '../ingest/latest-store.ts';

/** GET /api/host/status: the newest host reading the gatekeeper sent, or 503 NO_DATA. */
export function registerHostStatusRoute(app: FastifyInstance, latest: LatestStore): void {
  app.get('/api/host/status', { preHandler: requireSession }, async (_request, reply) => {
    const host = latest.getHost();
    if (!host) return reply.code(503).send({ error: 'NO_DATA' });
    return reply.code(200).send({ status: host.status, receivedAt: host.receivedAt.toISOString() });
  });
}
