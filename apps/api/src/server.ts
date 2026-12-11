import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { registerAuthRoutes } from './auth/routes.ts';
import { registerSessionHook } from './auth/session-hook.ts';
import type { Config } from './config.ts';
import type { Db } from '@vigia/db';
import { registerErrorHandler } from './errors.ts';
import { registerHealth } from './health.ts';
import { createLatestStore } from './ingest/latest-store.ts';
import { registerIngestRoutes } from './ingest/routes.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from './metrics/ensure-server.ts';
import { createMinuteAggregator } from './metrics/minute-aggregator.ts';
import { registerHistoryRoutes } from './metrics/history-routes.ts';
import { registerHostStatusRoute } from './metrics/host-status-route.ts';
import { registerCsrf } from './security/csrf.ts';
import { registerSecurityHeaders } from './security/headers.ts';
import { registerWeb } from './web/serve-web.ts';

export async function buildServer(
  config: Config,
  db: Db,
  clock: () => number = Date.now,
): Promise<FastifyInstance> {
  const app = fastify({ logger: config.nodeEnv !== 'test', trustProxy: config.trustProxy });
  await app.register(fastifyCookie);
  await app.register(fastifyRateLimit, {
    global: false,
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      error: 'rate_limited',
      retryAfterSeconds: Math.ceil(context.ttl / 1000),
    }),
  });
  const latest = createLatestStore(clock);
  app.decorate('latest', latest);
  const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
  const aggregator = createMinuteAggregator(db, serverId);
  // Writes the minute still open when the API shuts down.
  app.addHook('onClose', async () => {
    await aggregator.flush().catch((err: unknown) => {
      app.log.error({ err }, 'metrics: final flush failed');
    });
  });
  registerErrorHandler(app);
  registerSecurityHeaders(app);
  registerSessionHook(app, { db, cookieName: config.sessionCookieName, clock });
  registerCsrf(app, config);
  registerHealth(app, db);
  registerAuthRoutes(app, { db, config, clock });
  registerHostStatusRoute(app, latest);
  registerHistoryRoutes(app, { db, serverId, clock });
  // Without secret and IP (development/test only) ingest stays off: its routes do not exist.
  if (config.gatekeeperSecret && config.gatekeeperIp) {
    await registerIngestRoutes(app, {
      secret: config.gatekeeperSecret,
      gatekeeperIp: config.gatekeeperIp,
      latest,
      aggregator,
      now: clock,
    });
  }
  await registerWeb(app);
  return app;
}
