import type { FastifyInstance } from 'fastify';
import { AppsSnapshot, HostStatus } from '@vigia/shared';
import { createNonceStore } from '@vigia/shared/signing';
import { IngestError, sendIngestError } from './errors.ts';
import type { LatestStore } from './latest-store.ts';
import type { MinuteAggregator } from '../metrics/minute-aggregator.ts';
import { registerRawBody } from './raw-body.ts';
import { signedGuard } from './signed-guard.ts';

const NONCE_TTL_MS = 60_000;
const NONCE_MAX = 10_000;

export interface IngestDeps {
  secret: Buffer;
  gatekeeperIp: string;
  latest: LatestStore;
  aggregator: MinuteAggregator;
  now: () => number;
}

/** POST /api/internal/ingest/{host,apps}: signed reports from the gatekeeper, kept in memory. */
export async function registerIngestRoutes(app: FastifyInstance, deps: IngestDeps): Promise<void> {
  const nonceStore = createNonceStore({
    ttlMs: NONCE_TTL_MS,
    max: NONCE_MAX,
    startedAtS: Math.floor(deps.now() / 1000),
  });
  const preHandler = signedGuard({ ...deps, nonceStore }, 'api');

  await app.register((scope, _opts, done) => {
    registerRawBody(scope);
    scope.post('/api/internal/ingest/host', { preHandler }, async (request, reply) => {
      const parsed = HostStatus.safeParse(request.body);
      if (!parsed.success) return sendIngestError(reply, new IngestError('INGEST_INVALID', 'host status is invalid'));
      deps.latest.setHost(parsed.data);
      await deps.aggregator.addHost(parsed.data).catch((err: unknown) => {
        request.log.error({ err }, 'ingest: metrics write failed');
      });
      return reply.code(204).send();
    });
    scope.post('/api/internal/ingest/apps', { preHandler }, async (request, reply) => {
      const parsed = AppsSnapshot.safeParse(request.body);
      if (!parsed.success) return sendIngestError(reply, new IngestError('INGEST_INVALID', 'apps snapshot is invalid'));
      deps.latest.setApps(parsed.data);
      await deps.aggregator.addApps(parsed.data).catch((err: unknown) => {
        request.log.error({ err }, 'ingest: metrics write failed');
      });
      return reply.code(204).send();
    });
    done();
  });
}
