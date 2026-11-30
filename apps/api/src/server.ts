import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { registerAuthRoutes } from './auth/routes.ts';
import { registerSessionHook } from './auth/session-hook.ts';
import type { Config } from './config.ts';
import type { Db } from './db/client.ts';
import { registerErrorHandler } from './errors.ts';
import { registerHealth } from './health.ts';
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
  registerErrorHandler(app);
  registerSecurityHeaders(app);
  registerSessionHook(app, { db, cookieName: config.sessionCookieName, clock });
  registerCsrf(app, config);
  registerHealth(app, db);
  registerAuthRoutes(app, { db, config, clock });
  await registerWeb(app);
  return app;
}
