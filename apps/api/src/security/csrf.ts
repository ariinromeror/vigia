import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.ts';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function allowedOrigins(config: Pick<Config, 'domain' | 'port' | 'nodeEnv'>): string[] {
  const origins = [`https://${config.domain}`];
  if (config.nodeEnv !== 'production') origins.push(`http://localhost:${String(config.port)}`);
  return origins;
}

export function registerCsrf(app: FastifyInstance, config: Config): void {
  const origins = allowedOrigins(config);
  app.addHook('onRequest', async (request, reply) => {
    if (!UNSAFE_METHODS.has(request.method) || !request.url.startsWith('/api/')) return;
    const origin = request.headers.origin;
    const header = request.headers['x-csrf-token'];
    const originBad = origin === undefined || !origins.includes(origin);
    const tokenBad =
      request.session !== null &&
      (typeof header !== 'string' || !safeEqual(header, request.session.csrfToken));
    if (originBad || tokenBad) return reply.code(403).send({ error: 'csrf' });
  });
}
