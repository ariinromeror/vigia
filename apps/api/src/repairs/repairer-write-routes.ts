import { ProposeInput, REPAIRER_ACTOR, RepairerAppliedBody, RepairerNoteBody, RepairerRulesBody } from '@vigia/shared';
import { safeAudit } from '../audit/audit-request.ts';
import type { AuditDeps } from '../audit/audit-request.ts';
import { proposeRules } from '../noise/noise-store.ts';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { proposeRepair } from './proposals/propose.ts';
import { RepairError } from './repair-errors.ts';
import { replyRefusal } from './repair-reply.ts';
import { addRepairNote, moveRepair, openRepair } from './repair-store.ts';
import { getRepair } from './repair-views.ts';
import type { RepairerRoutesDeps } from './repairer-read-routes.ts';

const IdParam = z.object({ id: z.uuid() });
const BAD = { error: 'REPAIRER_BAD_REQUEST' } as const;

/** What Claude may change: take a problem, leave notes, say the code fix is in place, propose noise rules and server repairs. Nothing else. */
export function registerRepairerWriteRoutes(app: FastifyInstance, deps: RepairerRoutesDeps): void {
  const { db, serverId } = deps;
  const audit: AuditDeps = { db, serverId, now: deps.clock, log: app.log };
  const now = () => new Date(deps.clock());

  /** A refused repair request answers with its own name; any other error keeps the server's answers. */
  const named =
    (handler: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>) =>
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        return await handler(request, reply);
      } catch (err) {
        return replyRefusal(reply, err);
      }
    };

  app.post('/api/repairer/problems/:id/start', named(async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    if (!params.success) throw new RepairError('REPAIR_PROBLEM_NOT_FOUND', 'repairer: not a problem id');
    const { repair } = await openRepair(db, serverId, params.data.id, 'repairer', now());
    if (repair.state === 'to-repair') {
      await moveRepair(db, serverId, repair.id, 'in-progress', now(), { actor: REPAIRER_ACTOR });
    }
    return reply.send(await getRepair(db, serverId, repair.id));
  }));

  app.post('/api/repairer/repairs/:id/notes', named(async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    if (!params.success) throw new RepairError('REPAIR_NOT_FOUND', 'repairer: not a repair id');
    const body = RepairerNoteBody.safeParse(request.body);
    if (!body.success) return reply.code(400).send(BAD);
    await addRepairNote(db, serverId, params.data.id, REPAIRER_ACTOR, body.data.text, now());
    return reply.code(201).send({ added: true });
  }));

  app.post('/api/repairer/repairs/:id/applied', named(async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    if (!params.success) throw new RepairError('REPAIR_NOT_FOUND', 'repairer: not a repair id');
    const body = RepairerAppliedBody.safeParse(request.body);
    if (!body.success) return reply.code(400).send(BAD);
    const current = await getRepair(db, serverId, params.data.id);
    if (!current) throw new RepairError('REPAIR_NOT_FOUND', 'repairer: the repair does not exist');
    // Only the code fix of a repair Claude is working on: a waiting proposal is for Arin to decide.
    if (current.state !== 'in-progress') throw new RepairError('REPAIR_BAD_MOVE', `repairer: ${current.state} is not in-progress`);
    await moveRepair(db, serverId, current.id, 'watching', now(), { summary: body.data.summary, actor: REPAIRER_ACTOR });
    return reply.send(await getRepair(db, serverId, current.id));
  }));

  app.post('/api/repairer/repairs/:id/proposals', named(async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    if (!params.success) throw new RepairError('REPAIR_NOT_FOUND', 'repairer: not a repair id');
    const body = ProposeInput.safeParse(request.body);
    if (!body.success) return reply.code(400).send(BAD);
    return reply.code(201).send(await proposeRepair(deps.proposals, params.data.id, body.data));
  }));

  app.post('/api/repairer/noise-rules', async (request, reply) => {
    const body = RepairerRulesBody.safeParse(request.body);
    if (!body.success) return reply.code(400).send(BAD);
    const ids = await proposeRules(db, serverId, body.data.rules, REPAIRER_ACTOR, now());
    for (const [i, id] of ids.entries()) {
      await safeAudit(audit, {
        actor: REPAIRER_ACTOR,
        device: null,
        event: 'noise.proposed',
        target: id,
        detail: { app: body.data.rules[i]?.subject ?? '', rule: id },
        result: 'ok',
      });
    }
    return reply.code(201).send({ ids });
  });
}
