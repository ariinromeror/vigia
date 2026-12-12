import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import type { ChangeTopic } from '../live/change-hub.ts';
import { registerMaintenanceRoutes } from './maintenance-routes.ts';
import { registerPushRoutes } from './push-routes.ts';
import { registerRulesRoutes } from './rules-routes.ts';
import { registerNotifySettingsRoutes } from './settings-routes.ts';

export interface AlertsRoutesDeps {
  db: Db;
  serverId: string;
  clock: () => number;
  vapidPublicKey?: string | undefined;
  onChanged?: ((topic: ChangeTopic) => void) | undefined;
}

/** All phone-alert routes: push phones, rules, maintenance and the notify switch. */
export function registerAlertsRoutes(app: FastifyInstance, deps: AlertsRoutesDeps): void {
  const { db, serverId, clock } = deps;
  registerPushRoutes(app, { db, serverId, clock, vapidPublicKey: deps.vapidPublicKey });
  registerRulesRoutes(app, { db, serverId, clock });
  registerMaintenanceRoutes(app, { db, serverId, clock, onChanged: deps.onChanged });
  registerNotifySettingsRoutes(app, { db, serverId, clock });
}
