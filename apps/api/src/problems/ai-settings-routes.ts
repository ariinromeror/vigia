import { getSetting, setSetting } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireSession } from '../auth/require-session.ts';

export interface AiSettingsDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

const Body = z
  .object({ language: z.enum(['es', 'en']).optional(), summary: z.boolean().optional() })
  .strict();

const AccessSchema = z.object({
  panelOk: z.number(),
  panelFailed: z.number(),
  sshOk: z.number(),
  sshFailed: z.number(),
});
const LatestSchema = z.object({
  day: z.string(),
  text: z.string(),
  provider: z.string(),
  // Summaries saved before v2 have no login counts.
  access: AccessSchema.optional(),
});

/** /api/settings/ai: the language of explanations, the daily summary switch and the latest summary. */
export function registerAiSettingsRoutes(app: FastifyInstance, deps: AiSettingsDeps): void {
  const { db, serverId } = deps;

  async function read() {
    const language = (await getSetting(db, serverId, 'ai.language')) === 'en' ? 'en' : 'es';
    const summary = (await getSetting(db, serverId, 'ai.summary')) === true;
    const latest = LatestSchema.safeParse(await getSetting(db, serverId, 'ai.summary-latest'));
    return { language, summary, latest: latest.success ? latest.data : null };
  }

  app.get('/api/settings/ai', { preHandler: requireSession }, read);

  app.put('/api/settings/ai', { preHandler: requireSession }, async (request, reply) => {
    const body = Body.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: 'AI_SETTINGS_INVALID' });
    const now = new Date(deps.clock());
    if (body.data.language !== undefined) await setSetting(db, serverId, 'ai.language', body.data.language, now);
    if (body.data.summary !== undefined) await setSetting(db, serverId, 'ai.summary', body.data.summary, now);
    return read();
  });
}
