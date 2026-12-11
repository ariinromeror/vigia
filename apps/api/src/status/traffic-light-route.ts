import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import type { TrafficLightService } from './traffic-light-service.ts';

/** GET /api/status/traffic-light: the current light and its reasons. */
export function registerTrafficLightRoute(app: FastifyInstance, service: TrafficLightService): void {
  app.get('/api/status/traffic-light', { preHandler: requireSession }, async (_request, reply) =>
    reply.code(200).send(await service.compute()),
  );
}
