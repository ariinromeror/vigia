import type { FastifyInstance } from 'fastify';
import type { AuditDeps } from '../audit/audit-request.ts';
import { registerRepairerReadRoutes } from './repairer-read-routes.ts';
import type { RepairerRoutesDeps } from './repairer-read-routes.ts';
import { addRepairerUsageHook } from './repairer-usage.ts';
import { registerRepairerWriteRoutes } from './repairer-write-routes.ts';

/** The whole door for Claude, in its own scope so the usage hook and the error names touch nothing else. */
export function registerRepairerRoutes(app: FastifyInstance, deps: RepairerRoutesDeps): void {
  const audit: AuditDeps = { db: deps.db, serverId: deps.serverId, now: deps.clock, log: app.log };
  void app.register((scope, _options, done) => {
    addRepairerUsageHook(scope, audit, deps.clock);
    registerRepairerReadRoutes(scope, deps);
    registerRepairerWriteRoutes(scope, deps);
    done();
  });
}
