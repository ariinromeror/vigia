import { alertOutbox, pushSubscriptions } from '@vigia/db';
import type { Db } from '@vigia/db';
import { PushSubscriptionInput } from '@vigia/shared';
import { asc, and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { auditRequest } from '../audit/audit-request.ts';
import { requireSession } from '../auth/require-session.ts';

export interface PushRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
  vapidPublicKey?: string | undefined;
}

const TEST_BODY = {
  es: 'Notificación de prueba: si la ves, los avisos funcionan',
  en: 'Test notification: if you see it, alerts work',
};
const isUuid = (id: string) => z.uuid().safeParse(id).success;
const invalid = { error: 'PUSH_SUBSCRIPTION_INVALID' };
const notFound = { error: 'PUSH_SUBSCRIPTION_NOT_FOUND' };

/** /api/push: phone subscriptions and a test notice. Endpoint and keys are never returned. */
export function registerPushRoutes(app: FastifyInstance, deps: PushRoutesDeps): void {
  const { db, serverId } = deps;
  const auditDeps = { db, serverId, now: deps.clock, log: app.log };

  app.get('/api/push/config', { preHandler: requireSession }, async (_request, reply) =>
    reply.code(200).send({ publicKey: deps.vapidPublicKey ?? null }),
  );

  app.post('/api/push/subscriptions', { preHandler: requireSession }, async (request, reply) => {
    const body = PushSubscriptionInput.safeParse(request.body);
    if (!body.success) return reply.code(400).send(invalid);
    const { endpoint, keys, label, lang } = body.data;
    const changing = { p256dh: keys.p256dh, auth: keys.auth, label, lang };
    const [row] = await db
      .insert(pushSubscriptions)
      .values({ serverId, endpoint, ...changing })
      .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: changing })
      .returning();
    await auditRequest(auditDeps, request, 'push.added', { label });
    return reply.code(201).send({ id: row?.id });
  });

  app.get('/api/push/subscriptions', { preHandler: requireSession }, async (_request, reply) => {
    const rows = await db
      .select({
        id: pushSubscriptions.id,
        label: pushSubscriptions.label,
        createdAt: pushSubscriptions.createdAt,
        lastOkAt: pushSubscriptions.lastOkAt,
        lastError: pushSubscriptions.lastError,
      })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.serverId, serverId))
      .orderBy(asc(pushSubscriptions.createdAt));
    const items = rows.map((r) => ({
      id: r.id,
      label: r.label,
      createdAt: r.createdAt.toISOString(),
      lastOkAt: r.lastOkAt?.toISOString() ?? null,
      lastError: r.lastError,
    }));
    return reply.code(200).send({ items });
  });

  app.delete('/api/push/subscriptions/:id', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!isUuid(id)) return reply.code(404).send(notFound);
    const gone = await db
      .delete(pushSubscriptions)
      .where(and(eq(pushSubscriptions.id, id), eq(pushSubscriptions.serverId, serverId)))
      .returning();
    if (!gone[0]) return reply.code(404).send(notFound);
    await auditRequest(auditDeps, request, 'push.removed', { label: gone[0].label });
    return reply.code(204).send();
  });

  app.post('/api/push/test', { preHandler: requireSession }, async (_request, reply) => {
    const [oldest] = await db
      .select({ lang: pushSubscriptions.lang })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.serverId, serverId))
      .orderBy(asc(pushSubscriptions.createdAt))
      .limit(1);
    if (!oldest) return reply.code(409).send(invalid);
    await db.insert(alertOutbox).values({
      serverId,
      ruleId: 'test',
      title: '🔵 Vigía',
      body: oldest.lang === 'en' ? TEST_BODY.en : TEST_BODY.es,
      url: '/',
      tag: 'test',
      urgency: 'normal',
    });
    return reply.code(202).send({ queued: true });
  });
}
