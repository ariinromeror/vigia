import type { FastifyInstance } from 'fastify';
import { AppsSnapshot, HostStatus } from '@vigia/shared';
import { createNonceStore } from '@vigia/shared/signing';
import type { AppCardSync } from '../app-cards/sync-app-cards.ts';
import { IngestError, sendIngestError } from './errors.ts';
import type { LatestStore } from './latest-store.ts';
import type { MinuteAggregator } from '../metrics/minute-aggregator.ts';
import { registerRawBody } from './raw-body.ts';
import { signedGuard } from './signed-guard.ts';
import { registerEventsRoute } from './events-route.ts';
import type { ChangedTopic } from './events-route.ts';
import type { Db } from '@vigia/db';
import type { SnapshotScheduler } from '../repairs/report/log-snapshot.ts';
import type { StartupAnchors } from '../problems/grouping/startup-windows.ts';
import { createAlertHooks } from '../alerts/producers/alert-hooks.ts';
import { recordAppTransitions } from '../timeline/record-app-transitions.ts';

const NONCE_TTL_MS = 60_000;
const NONCE_MAX = 10_000;

export interface IngestDeps {
  secret: Buffer;
  gatekeeperIp: string;
  latest: LatestStore;
  anchors: StartupAnchors;
  aggregator: MinuteAggregator;
  cards: AppCardSync;
  db: Db;
  serverId: string;
  onChanged?: ((topic: ChangedTopic) => void) | undefined;
  snapshots?: SnapshotScheduler | undefined;
  now: () => number;
}

/** POST /api/internal/ingest/{host,apps,events}: signed reports from the gatekeeper, kept in memory. */
export async function registerIngestRoutes(app: FastifyInstance, deps: IngestDeps): Promise<void> {
  const nonceStore = createNonceStore({
    ttlMs: NONCE_TTL_MS,
    max: NONCE_MAX,
    startedAtS: Math.floor(deps.now() / 1000),
  });
  const alertHooks = createAlertHooks(deps);
  const preHandler = signedGuard({ ...deps, nonceStore }, 'api');

  await app.register((scope, _opts, done) => {
    registerRawBody(scope);
    scope.post('/api/internal/ingest/host', { preHandler }, async (request, reply) => {
      const parsed = HostStatus.safeParse(request.body);
      if (!parsed.success)
        return sendIngestError(reply, new IngestError('INGEST_INVALID', 'host status is invalid'));
      deps.latest.setHost(parsed.data);
      await deps.aggregator.addHost(parsed.data).catch((err: unknown) => {
        request.log.error({ err }, 'ingest: metrics write failed');
      });
      await alertHooks.onHost(parsed.data, request.log);
      return reply.code(204).send();
    });
    scope.post('/api/internal/ingest/apps', { preHandler }, async (request, reply) => {
      const parsed = AppsSnapshot.safeParse(request.body);
      if (!parsed.success)
        return sendIngestError(
          reply,
          new IngestError('INGEST_INVALID', 'apps snapshot is invalid'),
        );
      const previous = deps.latest.getApps()?.snapshot.apps ?? null;
      deps.latest.setApps(parsed.data);
      await deps.aggregator.addApps(parsed.data).catch((err: unknown) => {
        request.log.error({ err }, 'ingest: metrics write failed');
      });
      await deps.cards.sync(parsed.data.apps).catch((err: unknown) => {
        request.log.error({ err }, 'ingest: app cards write failed');
      });
      await recordAppTransitions(deps, previous, parsed.data).catch((err: unknown) => {
        request.log.error({ err }, 'ingest: timeline write failed');
      });
      await alertHooks.onApps(parsed.data, request.log);
      return reply.code(204).send();
    });
    registerEventsRoute(scope, {
      db: deps.db,
      serverId: deps.serverId,
      latest: deps.latest,
      anchors: deps.anchors,
      now: deps.now,
      preHandler,
      onChanged: deps.onChanged,
      snapshots: deps.snapshots,
    });
    done();
  });
}
