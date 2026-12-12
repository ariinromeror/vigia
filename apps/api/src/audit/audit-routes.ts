import { listAudit } from '@vigia/db';
import type { Db } from '@vigia/db';
import { AuditQuerySchema } from '@vigia/shared';
import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/require-session.ts';

export interface AuditRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

/** GET /api/audit: one page of the audit log, filtered by kind and date range. */
export function registerAuditRoutes(app: FastifyInstance, deps: AuditRoutesDeps): void {
  app.get('/api/audit', { preHandler: requireSession }, async (request, reply) => {
    const query = AuditQuerySchema.safeParse(request.query);
    if (!query.success) return reply.code(400).send({ error: 'AUDIT_QUERY_INVALID' });
    const { entries, total } = await listAudit(deps.db, deps.serverId, query.data, new Date(deps.clock()));
    return reply.code(200).send({ entries, total, page: query.data.page });
  });
}
