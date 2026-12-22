import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ProposalDeps } from './proposals/proposal-deps.ts';
import { buildProblemReport } from './report/build-report.ts';
import { buildWeekReport } from './report/week-report.ts';
import { listRepairs } from './repair-views.ts';

export interface RepairerRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
  /** What proposing a repair needs: the apps, the gatekeeper and the lock. */
  proposals: ProposalDeps;
}

const IdParam = z.object({ id: z.uuid() });

/** What Claude may read: who it is, the queue, the report of a problem and the report of the week. */
export function registerRepairerReadRoutes(app: FastifyInstance, deps: RepairerRoutesDeps): void {
  const { db, serverId } = deps;

  app.get('/api/repairer/whoami', (request) => Promise.resolve({ prefix: request.repairer?.prefix ?? '' }));

  app.get('/api/repairer/queue', async () => ({ items: await listRepairs(db, serverId, 'to-repair') }));

  app.get('/api/repairer/problems/:id/report', async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    const report = params.success
      ? await buildProblemReport(db, serverId, params.data.id, new Date(deps.clock()))
      : null;
    if (!report) return reply.code(404).send({ error: 'REPAIR_PROBLEM_NOT_FOUND' });
    return report;
  });

  app.get('/api/repairer/week-report', async () => buildWeekReport(db, serverId, new Date(deps.clock())));
}
