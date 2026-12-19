import type { Db } from '@vigia/db';
import type { VisitReply } from '@vigia/shared';
import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import { recordVisit } from './record-visit.ts';
import { readRecap } from './visit-recap.ts';

export interface VisitRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

/** POST /api/visit: notes that the person is using the panel and returns what happened while they were away. */
export function registerVisitRoutes(app: FastifyInstance, deps: VisitRoutesDeps): void {
  app.post('/api/visit', { preHandler: requireSession }, async (request, reply) => {
    if (!request.session) return reply.code(401).send({ error: 'AUTH_REQUIRED' });
    const who = { serverId: deps.serverId, userId: request.session.userId };
    const gap = await recordVisit(deps.db, who, deps.clock());
    const body: VisitReply = { recap: gap ? await readRecap(deps.db, deps.serverId, gap) : null };
    return reply.code(200).send(body);
  });
}
