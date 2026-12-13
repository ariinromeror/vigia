import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import { readBackupsOverview } from './backups-overview.ts';

export interface BackupsRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
  /** Time zone of the server's backup timer; defaults to the process zone. */
  timeZone?: string;
}

/** GET /api/backups: latest backup state, next run and the last 30 runs. */
export function registerBackupsRoutes(app: FastifyInstance, deps: BackupsRoutesDeps): void {
  const timeZone = deps.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  app.get('/api/backups', { preHandler: requireSession }, async (_request, reply) =>
    reply.code(200).send(await readBackupsOverview(deps.db, deps.serverId, new Date(deps.clock()), timeZone)),
  );
}
