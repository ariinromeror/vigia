import { appSettings } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { NotifySettings } from '@vigia/shared';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireSession } from '../auth/require-session.ts';

export interface NotifySettingsDeps {
  db: Db;
  serverId: string;
  clock: () => number;
}

const Body = z.object({ enabled: z.boolean() });
const Heartbeat = z.object({ lastOkAt: z.string().nullable(), lastError: z.string().nullable() });

/** /api/settings/notify: the master switch for phone alerts plus the last heartbeat result. */
export function registerNotifySettingsRoutes(app: FastifyInstance, deps: NotifySettingsDeps): void {
  const { db, serverId } = deps;

  const readValue = async (key: string): Promise<unknown> => {
    const [row] = await db
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(and(eq(appSettings.serverId, serverId), eq(appSettings.key, key)));
    return row?.value;
  };

  const read = async (): Promise<NotifySettings> => {
    const notify = Body.safeParse(await readValue('notify'));
    const heartbeat = Heartbeat.safeParse(await readValue('heartbeat'));
    return {
      enabled: notify.success ? notify.data.enabled : true,
      heartbeat: heartbeat.success ? heartbeat.data : { lastOkAt: null, lastError: null },
    };
  };

  app.get('/api/settings/notify', { preHandler: requireSession }, async (_request, reply) =>
    reply.code(200).send(await read()),
  );

  app.put('/api/settings/notify', { preHandler: requireSession }, async (request, reply) => {
    const body = Body.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: 'SETTINGS_INVALID' });
    const values = { value: { enabled: body.data.enabled }, updatedAt: new Date(deps.clock()) };
    await db
      .insert(appSettings)
      .values({ serverId, key: 'notify', ...values })
      .onConflictDoUpdate({ target: [appSettings.serverId, appSettings.key], set: values });
    return reply.code(200).send(await read());
  });
}
