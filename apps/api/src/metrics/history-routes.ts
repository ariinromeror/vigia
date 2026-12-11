import type { FastifyInstance, FastifyReply } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import type { Db } from '@vigia/db';
import { RANGES, parseRange, queryAppHistory, queryHostHistory } from './history-query.ts';

export interface HistoryDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

const invalidRange = (reply: FastifyReply) => reply.code(400).send({ error: 'INVALID_RANGE' });

/** GET /api/metrics/host and GET /api/apps/:name/metrics: per-minute history grouped into buckets. */
export function registerHistoryRoutes(app: FastifyInstance, deps: HistoryDeps): void {
  app.get('/api/metrics/host', { preHandler: requireSession }, async (request, reply) => {
    const range = parseRange((request.query as { range?: unknown }).range);
    if (!range) return invalidRange(reply);
    const points = await queryHostHistory(deps.db, deps.serverId, range, deps.clock());
    return reply.code(200).send({ range, bucketS: RANGES[range].bucketS, points });
  });

  app.get('/api/apps/:name/metrics', { preHandler: requireSession }, async (request, reply) => {
    const range = parseRange((request.query as { range?: unknown }).range);
    if (!range) return invalidRange(reply);
    const { name } = request.params as { name: string };
    const points = await queryAppHistory(deps.db, deps.serverId, name, range, deps.clock());
    return reply.code(200).send({ range, bucketS: RANGES[range].bucketS, points });
  });
}
