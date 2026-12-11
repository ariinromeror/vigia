import { AppInfo, AppNameSchema } from '@vigia/shared';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import { GatekeeperOpError, GatekeeperUnavailableError } from '../gatekeeper-client/index.ts';
import type { GatekeeperClient } from '../gatekeeper-client/index.ts';

// What the gatekeeper's refusal means for the panel: status it sent -> [our status, our code].
const REFUSALS: Record<number, [number, string]> = {
  400: [400, 'BAD_APP_NAME'],
  403: [403, 'APP_NOT_MANAGEABLE'],
  404: [404, 'APP_NOT_FOUND'],
};

function sendGatekeeperFailure(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof GatekeeperUnavailableError) {
    return reply.code(503).send({ error: 'GATEKEEPER_UNAVAILABLE' });
  }
  if (err instanceof GatekeeperOpError) {
    const [status, error] = REFUSALS[err.status] ?? [503, 'GATEKEEPER_UNAVAILABLE'];
    return reply.code(status).send({ error });
  }
  throw err;
}

/** GET /api/apps (latest snapshot) and GET /api/apps/:name (one app, asked live to the gatekeeper). */
export function registerAppsRoutes(app: FastifyInstance, gatekeeper: GatekeeperClient): void {
  app.get('/api/apps', { preHandler: requireSession }, async (_request, reply) => {
    const apps = app.latest.getApps();
    if (!apps) return reply.code(503).send({ error: 'NO_DATA' });
    return reply.code(200).send({ snapshot: apps.snapshot, receivedAt: apps.receivedAt.toISOString() });
  });

  app.get('/api/apps/:name', { preHandler: requireSession }, async (request, reply) => {
    const { name } = request.params as { name: string };
    if (!AppNameSchema.safeParse(name).success) return reply.code(400).send({ error: 'BAD_APP_NAME' });
    try {
      const info = await gatekeeper.call('getAppMetrics', { name }, AppInfo);
      return await reply.code(200).send(info);
    } catch (err) {
      return sendGatekeeperFailure(reply, err);
    }
  });
}
