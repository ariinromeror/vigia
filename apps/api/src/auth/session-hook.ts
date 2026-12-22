import type { FastifyInstance } from 'fastify';
import type { Db } from '@vigia/db';
import { BACKGROUND_RELOAD_HEADER } from '@vigia/shared';
import { isRepairerRequest } from '../repairs/key/is-repairer-request.ts';
import { peekSession } from './peek-session.ts';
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
    // The repairer door is opened by its own key, never by a browser session.
    if (isRepairerRequest(request)) return;
    const token = request.cookies[deps.cookieName];
    if (!token) return;
    // A screen that reloads by itself must not keep a session alive either. The mark only takes away.
    const background = request.method === 'GET' && request.headers[BACKGROUND_RELOAD_HEADER] !== undefined;
    request.session = await (background ? peekSession : touchSession)(deps.db, token, deps.clock());
  });
}
