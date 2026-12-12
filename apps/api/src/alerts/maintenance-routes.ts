import { activeMaintenance, closeTimelinePeriod, insertTimelineEvent, maintenanceWindows } from '@vigia/db';
import type { Db } from '@vigia/db';
import { MaintenanceInput } from '@vigia/shared';
import type { MaintenanceWindow } from '@vigia/shared';
import { and, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { auditRequest } from '../audit/audit-request.ts';
import { requireSession } from '../auth/require-session.ts';
import type { ChangeTopic } from '../live/change-hub.ts';

export interface MaintenanceRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
  onChanged?: ((topic: ChangeTopic) => void) | undefined;
}

const MIN_MS = 60_000;
const EXTEND_MIN = 30;
const MAX_TOTAL_MS = 24 * 60 * MIN_MS;
const Patch = z.object({ action: z.enum(['end', 'extend']) });
const isUuid = (id: string) => z.uuid().safeParse(id).success;
const invalid = { error: 'MAINTENANCE_INVALID' };
const notFound = { error: 'MAINTENANCE_NOT_FOUND' };

function toWindow(row: typeof maintenanceWindows.$inferSelect): MaintenanceWindow {
  return {
    id: row.id,
    scope: row.scope,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
  };
}

/** /api/maintenance: quiet periods that mute alerts; each one is also a timeline period. */
export function registerMaintenanceRoutes(app: FastifyInstance, deps: MaintenanceRoutesDeps): void {
  const { db, serverId } = deps;
  const auditDeps = { db, serverId, now: deps.clock, log: app.log };
  const notify = (): void => {
    deps.onChanged?.('timeline');
    deps.onChanged?.('status');
  };

  app.get('/api/maintenance', { preHandler: requireSession }, async (_request, reply) =>
    reply.code(200).send(await activeMaintenance(db, serverId, new Date(deps.clock()))),
  );

  app.post('/api/maintenance', { preHandler: requireSession }, async (request, reply) => {
    const body = MaintenanceInput.safeParse(request.body);
    if (!body.success) return reply.code(400).send(invalid);
    const { scope, minutes } = body.data;
    const startsAt = new Date(deps.clock());
    const active = await activeMaintenance(db, serverId, startsAt);
    if (active.some((w) => w.scope === scope)) return reply.code(400).send(invalid);
    const [row] = await db
      .insert(maintenanceWindows)
      .values({ serverId, scope, startsAt, endsAt: new Date(startsAt.getTime() + minutes * MIN_MS) })
      .returning();
    if (!row) throw new Error('maintenance: insert returned no row');
    await insertTimelineEvent(db, {
      serverId,
      at: startsAt,
      kind: 'maintenance',
      subject: scope,
      appName: scope === 'all' ? null : scope,
      refId: row.id,
      data: { minutes },
    });
    notify();
    await auditRequest(auditDeps, request, 'maintenance.started', { scope, minutes });
    return reply.code(201).send(toWindow(row));
  });

  app.patch('/api/maintenance/:id', { preHandler: requireSession }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const now = new Date(deps.clock());
    const [open] = isUuid(id)
      ? await db
          .select()
          .from(maintenanceWindows)
          .where(
            and(
              eq(maintenanceWindows.id, id),
              eq(maintenanceWindows.serverId, serverId),
              isNull(maintenanceWindows.endedAt),
            ),
          )
      : [];
    if (!open) return reply.code(404).send(notFound);
    const body = Patch.safeParse(request.body);
    if (!body.success) return reply.code(400).send(invalid);

    if (body.data.action === 'end') {
      const [row] = await db
        .update(maintenanceWindows)
        .set({ endedAt: now })
        .where(eq(maintenanceWindows.id, id))
        .returning();
      await closeTimelinePeriod(db, { serverId, kind: 'maintenance', refId: id, endedAt: now });
      notify();
      await auditRequest(auditDeps, request, 'maintenance.ended', { scope: open.scope });
      return reply.code(200).send(toWindow(row ?? open));
    }
    const endsAt = new Date(open.endsAt.getTime() + EXTEND_MIN * MIN_MS);
    if (endsAt.getTime() - open.startsAt.getTime() > MAX_TOTAL_MS) return reply.code(400).send(invalid);
    const [row] = await db
      .update(maintenanceWindows)
      .set({ endsAt })
      .where(eq(maintenanceWindows.id, id))
      .returning();
    notify();
    await auditRequest(auditDeps, request, 'maintenance.extended', { scope: open.scope, minutes: EXTEND_MIN });
    return reply.code(200).send(toWindow(row ?? open));
  });
}
