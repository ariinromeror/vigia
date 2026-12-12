import { WebCheckInput } from '@vigia/shared';
import type { WebCheck } from '@vigia/shared';
import { webChecks } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { auditRequest } from '../audit/audit-request.ts';
import { requireSession } from '../auth/require-session.ts';

export interface ChecksDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

const PatchBody = z
  .object({
    name: z.string(),
    url: z.string(),
    intervalS: z.number(),
    timeoutS: z.number(),
    enabled: z.boolean(),
  })
  .partial()
  .strict();

type Row = typeof webChecks.$inferSelect;

function toWebCheck(row: Row): WebCheck {
  const { id, name, url, appName, intervalS, timeoutS, enabled } = row;
  return { id, name, url, kind: row.kind as WebCheck['kind'], appName, intervalS, timeoutS, enabled };
}

const isUuid = (id: string) => z.uuid().safeParse(id).success;
const invalid = { error: 'CHECK_INVALID' };
const notFound = { error: 'CHECK_NOT_FOUND' };

/** CRUD for web checks: /api/checks and /api/checks/:id (all need a session; writes need CSRF). */
export function registerChecksRoutes(app: FastifyInstance, deps: ChecksDeps): void {
  const { db, serverId } = deps;
  const auditDeps = { db, serverId, now: deps.clock, log: app.log };
  const own = (id: string) => and(eq(webChecks.id, id), eq(webChecks.serverId, serverId));

  app.get('/api/checks', { preHandler: requireSession }, async (_request, reply) => {
    const rows = await db.select().from(webChecks).where(eq(webChecks.serverId, serverId)).orderBy(webChecks.createdAt);
    return reply.code(200).send(rows.map(toWebCheck));
  });

  app.post('/api/checks', { preHandler: requireSession }, async (request, reply) => {
    const parsed = WebCheckInput.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(invalid);
    const [row] = await db
      .insert(webChecks)
      .values({ ...parsed.data, appName: parsed.data.appName ?? null, serverId })
      .returning();
    if (!row) throw new Error('checks: insert returned no row');
    await auditRequest(auditDeps, request, 'check.created', { title: row.name });
    return reply.code(201).send(toWebCheck(row));
  });

  app.patch('/api/checks/:id', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!isUuid(id)) return reply.code(404).send(notFound);
    const [current] = await db.select().from(webChecks).where(own(id));
    if (!current) return reply.code(404).send(notFound);
    const patch = PatchBody.safeParse(request.body);
    if (!patch.success) return reply.code(400).send(invalid);
    const { enabled, ...fields } = patch.data;
    const merged = { ...toWebCheck(current), ...fields };
    const valid = WebCheckInput.safeParse({ ...merged, appName: merged.appName ?? undefined });
    if (!valid.success) return reply.code(400).send(invalid);
    const { name, url, intervalS, timeoutS } = valid.data;
    const [row] = await db
      .update(webChecks)
      .set({ name, url, intervalS, timeoutS, enabled: enabled ?? current.enabled })
      .where(own(id))
      .returning();
    if (!row) return reply.code(404).send(notFound);
    await auditRequest(auditDeps, request, 'check.changed', { title: row.name });
    return reply.code(200).send(toWebCheck(row));
  });

  app.delete('/api/checks/:id', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!isUuid(id)) return reply.code(404).send(notFound);
    const [current] = await db.select({ name: webChecks.name }).from(webChecks).where(own(id));
    if (!current) return reply.code(404).send(notFound);
    await db.delete(webChecks).where(own(id));
    await auditRequest(auditDeps, request, 'check.deleted', { title: current.name });
    return reply.code(204).send();
  });
}
