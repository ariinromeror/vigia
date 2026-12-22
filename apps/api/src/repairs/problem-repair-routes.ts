import { appCards, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireSession } from '../auth/require-session.ts';
import { RepairError } from './repair-errors.ts';
import { replyRefusal } from './repair-reply.ts';
import { openRepair } from './repair-store.ts';
import { activeRepairOf, getRepair } from './repair-views.ts';

const IdParam = z.object({ id: z.uuid() });

interface Deps {
  db: Db;
  serverId: string;
  now: () => number;
}

/** The repository on the card of the problem's first app; null when the problem has no app or the card no repo. */
async function repoOf(db: Db, serverId: string, problemId: string): Promise<string | null> {
  const [problem] = await db
    .select({ apps: problems.apps })
    .from(problems)
    .where(and(eq(problems.id, problemId), eq(problems.serverId, serverId)));
  if (!problem) throw new RepairError('REPAIR_PROBLEM_NOT_FOUND', 'repair: the problem does not exist');
  const app = problem.apps[0];
  if (app === undefined) return null;
  const [card] = await db
    .select({ repo: appCards.repo })
    .from(appCards)
    .where(and(eq(appCards.serverId, serverId), eq(appCards.appName, app)));
  return card?.repo ?? null;
}

/** The buttons of one problem: what is in the Reparador for it, and «Dejar para reparar». Session only. */
export function registerProblemRepairRoutes(app: FastifyInstance, { db, serverId, now }: Deps): void {
  app.get('/api/problems/:id/repair', { preHandler: requireSession }, async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'REPAIR_BAD_REQUEST' });
    try {
      const repo = await repoOf(db, serverId, params.data.id);
      return await reply.send({ repair: await activeRepairOf(db, serverId, params.data.id), repo });
    } catch (err) {
      return replyRefusal(reply, err);
    }
  });

  app.post('/api/problems/:id/repair', { preHandler: requireSession }, async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'REPAIR_BAD_REQUEST' });
    try {
      const { repair, created } = await openRepair(db, serverId, params.data.id, 'panel', new Date(now()));
      return await reply.code(created ? 201 : 200).send(await getRepair(db, serverId, repair.id));
    } catch (err) {
      return replyRefusal(reply, err);
    }
  });
}
