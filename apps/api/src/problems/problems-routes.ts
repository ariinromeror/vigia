import { ProblemListQuery, ProblemStatusInput } from '@vigia/shared';
import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { auditRequest } from '../audit/audit-request.ts';
import { requireSession } from '../auth/require-session.ts';
import type { ChangeTopic } from '../live/change-hub.ts';
import { getProblem, listOccurrences, listProblems } from './problems-query.ts';
import { setProblemStatus } from './problem-status.ts';

export interface ProblemsRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
  onChanged?: ((topic: ChangeTopic) => void) | undefined;
}

const EventsQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(50) });
const isUuid = (id: string) => z.uuid().safeParse(id).success;
const invalid = { error: 'PROBLEM_INVALID' };
const notFound = { error: 'PROBLEM_NOT_FOUND' };

/** /api/problems: list, detail (no note text), latest occurrences and status changes. */
export function registerProblemsRoutes(app: FastifyInstance, deps: ProblemsRoutesDeps): void {
  const { db, serverId } = deps;
  const auditDeps = { db, serverId, now: deps.clock, log: app.log };

  app.get('/api/problems', { preHandler: requireSession }, async (request, reply) => {
    const query = ProblemListQuery.safeParse(request.query);
    if (!query.success) return reply.code(400).send(invalid);
    return reply.code(200).send(await listProblems(db, serverId, query.data));
  });

  app.get('/api/problems/:id', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const problem = isUuid(id) ? await getProblem(db, serverId, id) : null;
    if (!problem) return reply.code(404).send(notFound);
    return reply.code(200).send(problem);
  });

  app.get('/api/problems/:id/events', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!isUuid(id) || !(await getProblem(db, serverId, id))) return reply.code(404).send(notFound);
    const query = EventsQuery.safeParse(request.query);
    if (!query.success) return reply.code(400).send(invalid);
    return reply.code(200).send(await listOccurrences(db, id, query.data.limit));
  });

  app.patch('/api/problems/:id', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const problem = isUuid(id) ? await getProblem(db, serverId, id) : null;
    if (!problem) return reply.code(404).send(notFound);
    const body = ProblemStatusInput.safeParse(request.body);
    if (!body.success) return reply.code(400).send(invalid);
    await setProblemStatus(db, serverId, id, body.data.status, new Date(deps.clock()));
    deps.onChanged?.('problems');
    await auditRequest(auditDeps, request, 'problem.status', { title: problem.title, to: body.data.status });
    return reply.code(200).send(await getProblem(db, serverId, id));
  });
}
