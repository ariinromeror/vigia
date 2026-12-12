import {
  addExplainRequest,
  getExplanation,
  getSetting,
  listConnections,
  problems,
} from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireSession } from '../auth/require-session.ts';

export interface ExplainRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

const LangQuery = z.object({ lang: z.enum(['es', 'en']).optional() });
const isUuid = (id: string) => z.uuid().safeParse(id).success;
const notFound = { error: 'PROBLEM_NOT_FOUND' };
const invalid = { error: 'PROBLEM_INVALID' };

type Status = 'ready' | 'pending' | 'no-quota' | 'off';

/** /api/problems/:id/explanation (read) and /explain (ask for one in another language). The AI itself runs in the worker. */
export function registerExplainRoutes(app: FastifyInstance, deps: ExplainRoutesDeps): void {
  const { db, serverId } = deps;

  async function fingerprintOf(id: string): Promise<string | undefined> {
    if (!isUuid(id)) return undefined;
    const [row] = await db
      .select({ fingerprint: problems.fingerprint })
      .from(problems)
      .where(and(eq(problems.id, id), eq(problems.serverId, serverId)));
    return row?.fingerprint;
  }

  async function languageOf(lang: string | undefined): Promise<string> {
    return lang ?? ((await getSetting(db, serverId, 'ai.language')) === 'en' ? 'en' : 'es');
  }

  async function waitingStatus(): Promise<Status> {
    if ((await listConnections(db, serverId)).length === 0) return 'off';
    const state = (await getSetting(db, serverId, 'ai.status')) as { state?: string } | undefined;
    return state?.state === 'no-quota' ? 'no-quota' : 'pending';
  }

  app.get(
    '/api/problems/:id/explanation',
    { preHandler: requireSession },
    async (request, reply) => {
      const fingerprint = await fingerprintOf((request.params as { id: string }).id);
      if (!fingerprint) return reply.code(404).send(notFound);
      const query = LangQuery.safeParse(request.query);
      if (!query.success) return reply.code(400).send(invalid);
      const lang = await languageOf(query.data.lang);
      const found = await getExplanation(db, serverId, fingerprint, lang);
      if (found) {
        const { simple, technical, confidence, provider, model } = found;
        return reply
          .code(200)
          .send({
            status: 'ready',
            explanation: { simple, technical, confidence, lang, provider, model },
          });
      }
      return reply.code(200).send({ status: await waitingStatus() });
    },
  );

  app.post('/api/problems/:id/explain', { preHandler: requireSession }, async (request, reply) => {
    const fingerprint = await fingerprintOf((request.params as { id: string }).id);
    if (!fingerprint) return reply.code(404).send(notFound);
    const query = LangQuery.safeParse(request.query);
    if (!query.success) return reply.code(400).send(invalid);
    const lang = await languageOf(query.data.lang);
    if (!(await getExplanation(db, serverId, fingerprint, lang))) {
      await addExplainRequest(db, serverId, { fingerprint, lang }, new Date(deps.clock()));
    }
    return reply.code(202).send({ status: await waitingStatus() });
  });
}
