import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { isRepairerRequest } from '../repairs/key/is-repairer-request.ts';
import type { Config } from '../config.ts';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
// Internal routes are authenticated by signature + source IP (ingest/signed-guard.ts), not by browser cookies.
const INTERNAL_PREFIX = '/api/internal/';
// The repairer key travels in a header a browser never adds by itself, so there is no CSRF to guard against there.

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
    if (request.url.startsWith(INTERNAL_PREFIX) || isRepairerRequest(request)) return;
    const origin = request.headers.origin;
    const header = request.headers['x-csrf-token'];
    const originBad = origin === undefined || !origins.includes(origin);
    const tokenBad =
      request.session !== null &&
      (typeof header !== 'string' || !safeEqual(header, request.session.csrfToken));
    if (originBad || tokenBad) return reply.code(403).send({ error: 'csrf' });
  });
}
