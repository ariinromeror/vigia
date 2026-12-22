import { ProposalStatus } from '@vigia/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { deviceLabel } from '../../auth/device-label.ts';
import { requireSession } from '../../auth/require-session.ts';
import { replyRefusal } from '../repair-reply.ts';
import { listRepairs } from '../repair-views.ts';
import { readScoreboard } from '../scoreboard.ts';
import { approveProposal } from './approve.ts';
import type { ProposalDeps } from './proposal-deps.ts';
import { listProposals } from './proposal-store.ts';
import { rejectProposal } from './reject.ts';

/** 6 approvals a minute per session; a second phone does not share the count. */
const RATE_LIMIT = {
  max: 6,
  timeWindow: '1 minute',
  hook: 'preHandler',
  keyGenerator: (request: { session?: { tokenHash: string } | null; ip: string }) =>
    request.session?.tokenHash ?? request.ip,
} as const;

const Section = z.enum(['to-repair', 'waiting', 'history']);
const IdParam = z.object({ id: z.uuid() });
const ApproveBody = z.strictObject({ code: z.string().regex(/^\d{6}$/) });
const BAD = { error: 'REPAIR_BAD_REQUEST' } as const;

/** What the owner sees and decides with a session: the repairs, the proposals, yes (with a code) and no. */
export function registerProposalRoutes(app: FastifyInstance, deps: ProposalDeps): void {
  const guard = { preHandler: requireSession, config: { rateLimit: RATE_LIMIT } };

  app.get('/api/repairs', { preHandler: requireSession }, async (request, reply) => {
    const query = z.object({ section: Section.default('to-repair') }).safeParse(request.query);
    if (!query.success) return reply.code(400).send(BAD);
    return { items: await listRepairs(deps.db, deps.serverId, query.data.section) };
  });

  app.get('/api/repairs/scoreboard', { preHandler: requireSession }, async () =>
    readScoreboard(deps.db, deps.serverId, new Date(deps.now())),
  );

  app.get('/api/repairs/proposals', { preHandler: requireSession }, async (request, reply) => {
    const query = z.object({ status: ProposalStatus.default('waiting') }).safeParse(request.query);
    if (!query.success) return reply.code(400).send(BAD);
    return { items: await listProposals(deps.db, deps.serverId, query.data.status) };
  });

  app.post('/api/repairs/proposals/:id/approve', guard, async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    const body = ApproveBody.safeParse(request.body);
    if (!params.success || !body.success || !request.session) return reply.code(400).send(BAD);
    try {
      const view = await approveProposal(deps, {
        proposalId: params.data.id,
        user: request.session.username,
        userId: request.session.userId,
        device: deviceLabel(request.headers['user-agent']),
        code: body.data.code,
      });
      return await reply.send(view);
    } catch (err) {
      return replyRefusal(reply, err);
    }
  });

  app.post('/api/repairs/proposals/:id/reject', guard, async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    if (!params.success || !request.session) return reply.code(400).send(BAD);
    try {
      const view = await rejectProposal(deps, {
        proposalId: params.data.id,
        user: request.session.username,
        device: deviceLabel(request.headers['user-agent']),
      });
      return await reply.send(view);
    } catch (err) {
      return replyRefusal(reply, err);
    }
  });
}
