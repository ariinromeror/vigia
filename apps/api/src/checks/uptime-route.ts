import { AppNameSchema } from '@vigia/shared';
import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import type { ChecksDeps } from './checks-routes.ts';
import { queryUptime } from './uptime.ts';

/** GET /api/apps/:name/uptime: percentages, 30 daily cells and the last result of the app's checks. */
export function registerUptimeRoute(app: FastifyInstance, deps: ChecksDeps & { clock: () => number }): void {
  app.get('/api/apps/:name/uptime', { preHandler: requireSession }, async (request, reply) => {
    const { name } = request.params as { name: string };
    if (!AppNameSchema.safeParse(name).success) return reply.code(400).send({ error: 'BAD_APP_NAME' });
    return reply.code(200).send(await queryUptime(deps.db, deps.serverId, name, deps.clock()));
  });
}
