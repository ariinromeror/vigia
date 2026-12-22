import os from 'node:os';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyWebsocket from '@fastify/websocket';
import fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { createCodeLock } from './actions/code-lock.ts';
import { registerActionsRoutes } from './actions/actions-routes.ts';
import { startVigiaWatch } from './alerts/producers/vigia-watch.ts';
import { registerAlertsRoutes } from './alerts/register-alerts-routes.ts';
import { registerBackupsRoutes } from './backups/backups-routes.ts';
import { registerAuditRoutes } from './audit/audit-routes.ts';
import { createAppCardSync } from './app-cards/sync-app-cards.ts';
import { registerAppsRoutes } from './apps/apps-routes.ts';
import { registerConnectionsRoutes } from './connections/connections-routes.ts';
import { registerHeartbeatUrlRoutes } from './connections/heartbeat-url-routes.ts';
import { httpProbe } from './connections/test-connection.ts';
import type { ConnectionProbe } from './connections/test-connection.ts';
import { registerChecksRoutes } from './checks/checks-routes.ts';
import { registerUptimeRoute } from './checks/uptime-route.ts';
import { registerNoiseRoutes } from './noise/noise-routes.ts';
import { registerNotesRoutes } from './problems/notes/notes-routes.ts';
import { startupAnchorsNow } from './problems/grouping/startup-windows.ts';
import type { StartupAnchors } from './problems/grouping/startup-windows.ts';
import { registerProblemsRoutes } from './problems/problems-routes.ts';
import { registerAiSettingsRoutes } from './problems/ai-settings-routes.ts';
import { registerExplainRoutes } from './problems/explain-routes.ts';
import { registerTimelineRoutes } from './timeline/timeline-routes.ts';
import { registerVisitRoutes } from './visit/visit-routes.ts';
import { createChallengeStore } from './auth/passkeys/challenge-store.ts';
import { registerPasskeyLoginRoutes } from './auth/passkeys/passkey-login-routes.ts';
import { registerPasskeyRoutes } from './auth/passkeys/passkey-routes.ts';
import { createLoginOutcome } from './auth/login-outcome.ts';
import { registerCloseSessionsRoute } from './auth/close-sessions-route.ts';
import { registerAuthRoutes } from './auth/routes.ts';
import { registerSessionHook } from './auth/session-hook.ts';
import type { Config } from './config.ts';
import type { Db } from '@vigia/db';
import { createGatekeeperClient } from './gatekeeper-client/index.ts';
import { registerErrorHandler } from './errors.ts';
import { registerHealth } from './health.ts';
import { createLatestStore } from './ingest/latest-store.ts';
import { registerIngestRoutes } from './ingest/routes.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from './metrics/ensure-server.ts';
import { createMinuteAggregator } from './metrics/minute-aggregator.ts';
import { registerHistoryRoutes } from './metrics/history-routes.ts';
import { registerHostStatusRoute } from './metrics/host-status-route.ts';
import { registerCsrf } from './security/csrf.ts';
import { registerSecurityHeaders } from './security/headers.ts';
import { MAX_PAYLOAD_BYTES } from './live/close-codes.ts';
import { createChangeHub } from './live/change-hub.ts';
import { createLogRelay } from './live/log-relay.ts';
import { createSessionRecheck } from './live/session-recheck.ts';
import { registerLiveRoute } from './live/live-route.ts';
import { registerTrafficLightRoute } from './status/traffic-light-route.ts';
import { createTrafficLightService } from './status/traffic-light-service.ts';
import { registerSetupRoutes } from './setup/setup-routes.ts';
import { createSnapshotScheduler } from './repairs/report/log-snapshot.ts';
import type { SnapshotScheduler } from './repairs/report/log-snapshot.ts';
import { collectRoutes } from './repairs/route-list.ts';
import { registerProblemRepairRoutes } from './repairs/problem-repair-routes.ts';
import { registerProposalRoutes } from './repairs/proposals/proposal-routes.ts';
import { createProposalDeps } from './repairs/proposals/proposal-wiring.ts';
import { registerRepairerRoutes } from './repairs/register-repairer-routes.ts';
import { registerRepairerKeyHook } from './repairs/key/key-hook.ts';
import { registerRepairerKeyRoutes } from './repairs/key/key-routes.ts';
import { privateNetworks } from './repairs/key/private-network.ts';
import { registerWeb } from './web/serve-web.ts';

export interface ServerOptions {
  /** Test hook: how a saved AI key is checked against its provider. */
  probe?: ConnectionProbe;
  /** Test hook: when the server booted and Vigía started. Default: measured once, now. */
  startupAnchors?: StartupAnchors;
  /** Test hook: stands in for the log snapshot scheduler. */
  snapshots?: SnapshotScheduler;
  /** Test hook: where the log lines go, so a test can look for secrets in them. */
  logStream?: { write: (line: string) => void };
}

export async function buildServer(
  config: Config,
  db: Db,
  clock: () => number = Date.now,
  options: ServerOptions = {},
): Promise<FastifyInstance> {
  const logger = options.logStream ? { level: 'info', stream: options.logStream } : config.nodeEnv !== 'test';
  const app = fastify({ logger, trustProxy: config.trustProxy });
  collectRoutes(app);
  await app.register(fastifyCookie);
  await app.register(fastifyRateLimit, {
    global: false,
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      error: 'rate_limited',
      retryAfterSeconds: Math.ceil(context.ttl / 1000),
    }),
  });
  await app.register(fastifyWebsocket, { options: { maxPayload: MAX_PAYLOAD_BYTES } });
  const latest = createLatestStore(clock);
  app.decorate('latest', latest);
  const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
  const anchors = options.startupAnchors ?? startupAnchorsNow(clock(), os.uptime());
  const aggregator = createMinuteAggregator(db, serverId);
  // Writes the minute still open when the API shuts down.
  app.addHook('onClose', async () => {
    await aggregator.flush().catch((err: unknown) => {
      app.log.error({ err }, 'metrics: final flush failed');
    });
  });
  registerErrorHandler(app);
  registerSecurityHeaders(app);
  registerSessionHook(app, { db, cookieName: config.sessionCookieName, clock });
  registerCsrf(app, config);
  registerRepairerKeyHook(app, { db, serverId, networks: privateNetworks(config.repairerExtraNetworks), clock });
  registerHealth(app, db);
  // One sign-in outcome for every way in, so they share the same alert window.
  const outcome = createLoginOutcome({ db, serverId, config, clock, log: app.log });
  // Challenges of sign-up and sign-in live in one store: each belongs to who asked for it.
  const challenges = createChallengeStore(clock);
  registerAuthRoutes(app, { db, serverId, config, clock, outcome });
  registerPasskeyLoginRoutes(app, { db, config, clock, challenges, outcome });
  registerSetupRoutes(app, { db, serverId, config, clock });
  registerHostStatusRoute(app, latest);
  registerHistoryRoutes(app, { db, serverId, clock });
  registerChecksRoutes(app, { db, serverId, clock });
  registerUptimeRoute(app, { db, serverId, clock });
  const gatekeeper = createGatekeeperClient(config);
  registerAppsRoutes(app, gatekeeper);
  // One lock for everything that asks for a fresh code, so wrong guesses add up across screens.
  const lock = createCodeLock();
  registerActionsRoutes(app, { db, serverId, config, clock, lock });
  // Removing a key tells every open live socket to look at its session right away.
  const recheck = createSessionRecheck();
  registerPasskeyRoutes(app, { db, serverId, config, clock, lock, challenges, recheck });
  registerCloseSessionsRoute(app, { db, serverId, config, clock, lock, recheck });
  registerConnectionsRoutes(app, { db, serverId, config, clock, lock, probe: options.probe ?? httpProbe });
  registerHeartbeatUrlRoutes(app, { db, serverId, config, clock, lock });
  registerRepairerKeyRoutes(app, { db, serverId, config, clock, lock });
  const proposals = createProposalDeps({ db, serverId, config, clock, lock, gatekeeper, log: app.log });
  registerProposalRoutes(app, proposals);
  registerProblemRepairRoutes(app, { db, serverId, now: clock });
  registerRepairerRoutes(app, { db, serverId, clock, proposals });
  const logRelay = createLogRelay({ stream: gatekeeper.streamLogs });
  // Open log streams to the gatekeeper end with the server.
  app.addHook('onClose', () => {
    logRelay.closeAll();
  });
  const trafficLight = createTrafficLightService({ db, serverId, latest, clock });
  registerTrafficLightRoute(app, trafficLight);
  const hub = createChangeHub();
  registerProblemsRoutes(app, { db, serverId, clock, onChanged: hub.notify });
  registerNoiseRoutes(app, { db, serverId, config, clock, lock, onChanged: hub.notify });
  registerNotesRoutes(app, { db, serverId, clock });
  registerExplainRoutes(app, { db, serverId, clock });
  registerAiSettingsRoutes(app, { db, serverId, clock });
  registerTimelineRoutes(app, { db, serverId, clock });
  registerVisitRoutes(app, { db, serverId, clock });
  registerAuditRoutes(app, { db, serverId, clock });
  registerBackupsRoutes(app, { db, serverId, clock });
  registerAlertsRoutes(app, { db, serverId, clock, vapidPublicKey: config.vapidPublicKey, onChanged: hub.notify });
  registerLiveRoute(app, { db, config, clock, logs: logRelay, trafficLight, changes: hub, recheck });
  // Without secret and IP (development/test only) ingest stays off: its routes do not exist.
  if (config.gatekeeperSecret && config.gatekeeperIp) {
    await registerIngestRoutes(app, {
      secret: config.gatekeeperSecret,
      gatekeeperIp: config.gatekeeperIp,
      latest,
      anchors,
      aggregator,
      cards: createAppCardSync(db, serverId, clock),
      db,
      serverId,
      onChanged: hub.notify,
      snapshots:
        options.snapshots ??
        createSnapshotScheduler({ db, serverId, readLogs: gatekeeper.readLogs, log: app.log, now: clock }),
      now: clock,
    });
    // Self-monitoring only makes sense when the gatekeeper is expected to report.
    const stopWatch = startVigiaWatch({ db, serverId, latest, clock, log: app.log });
    app.addHook('onClose', () => {
      stopWatch();
    });
  }
  await registerWeb(app);
  return app;
}
