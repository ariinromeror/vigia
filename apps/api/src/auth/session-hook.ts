import type { FastifyInstance } from 'fastify';
import type { Db } from '../db/client.ts';
import { touchSession } from './sessions.ts';
import type { SessionContext } from './sessions.ts';

declare module 'fastify' {
  interface FastifyRequest {
    session: SessionContext | null;
  }
}

export function registerSessionHook(
  app: FastifyInstance,
  deps: { db: Db; cookieName: string; clock: () => number },
): void {
  app.decorateRequest('session', null);
  app.addHook('onRequest', async (request) => {
    if (!request.url.startsWith('/api/')) return;
    const token = request.cookies[deps.cookieName];
    if (token) request.session = await touchSession(deps.db, token, deps.clock());
  });
}
