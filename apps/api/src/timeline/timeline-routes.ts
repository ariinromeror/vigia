import { TimelineQuery } from '@vigia/shared';
import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import { listTimeline } from './timeline-query.ts';

export interface TimelineRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

/** A repeated `kind=a&kind=b` arrives as an array, a single `kind=a` as a string. */
function normalize(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  const query = raw as Record<string, unknown>;
  return typeof query.kind === 'string' ? { ...query, kind: [query.kind] } : query;
}

/** GET /api/timeline: what happened on the server in a date range. */
export function registerTimelineRoutes(app: FastifyInstance, deps: TimelineRoutesDeps): void {
  app.get('/api/timeline', { preHandler: requireSession }, async (request, reply) => {
    const query = TimelineQuery.safeParse(normalize(request.query));
    if (!query.success) return reply.code(400).send({ error: 'TIMELINE_INVALID' });
    return reply.code(200).send(await listTimeline(deps.db, deps.serverId, query.data, deps.clock()));
  });
}
