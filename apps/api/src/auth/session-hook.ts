import type { FastifyInstance } from 'fastify';
import type { Db } from '@vigia/db';
import { touchSession } from './sessions.ts';
import type { SessionContext } from './sessions.ts';

declare module 'fastify' {
  interface FastifyRequest {
    session: SessionContext | null;
  }
}

const LIVE_PATH = '/api/live';

export function registerSessionHook(
  app: FastifyInstance,
  deps: { db: Db; cookieName: string; clock: () => number },
): void {
  app.decorateRequest('session', null);
  app.addHook('onRequest', async (request) => {
    if (!request.url.startsWith('/api/')) return;
    // Live data must not keep a session alive: /api/live only peeks at it.
    if (request.url.split('?')[0] === LIVE_PATH) return;
    const token = request.cookies[deps.cookieName];
    if (token) request.session = await touchSession(deps.db, token, deps.clock());
  });
}
