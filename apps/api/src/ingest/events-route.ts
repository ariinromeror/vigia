import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import { EventsBatch } from '@vigia/shared';
import type { Db } from '@vigia/db';
import { loadEventContext } from '../problems/grouping/event-context.ts';
import { recordEvents } from '../problems/grouping/record-events.ts';
import type { StartupAnchors } from '../problems/grouping/startup-windows.ts';
import { repairsCameBack } from '../repairs/came-back.ts';
import type { SnapshotScheduler } from '../repairs/report/log-snapshot.ts';
import { eventAlerts } from '../alerts/producers/event-alerts.ts';
import { raiseAlerts } from '../alerts/producers/raise-alerts.ts';
import { loadRuleParams, param } from '../alerts/producers/rule-params.ts';
import { IngestError, sendIngestError } from './errors.ts';
import type { LatestStore } from './latest-store.ts';

const BODY_LIMIT = 512 * 1024;

export type ChangedTopic = 'problems' | 'timeline';

export interface EventsRouteDeps {
  db: Db;
  serverId: string;
  latest: LatestStore;
  anchors: StartupAnchors;
  now: () => number;
  preHandler: preHandlerAsyncHookHandler;
  /** Takes the log lines of an app 30 s after one of its problems opens. */
  snapshots?: SnapshotScheduler | undefined;
  /** Called after a batch changed problems or the timeline (the change hub plugs in here). */
  onChanged?: ((topic: ChangedTopic) => void) | undefined;
}

/** POST /api/internal/ingest/events: signed batches of error events, grouped into problems. */
export function registerEventsRoute(scope: FastifyInstance, deps: EventsRouteDeps): void {
  scope.post(
    '/api/internal/ingest/events',
    { preHandler: deps.preHandler, bodyLimit: BODY_LIMIT },
    async (request, reply) => {
      const parsed = EventsBatch.safeParse(request.body);
      if (!parsed.success)
        return sendIngestError(reply, new IngestError('INGEST_INVALID', 'events batch is invalid'));
      const now = new Date(deps.now());
      const rules = await loadRuleParams(deps.db, deps.serverId, ['ssh-failed']).catch(
        (err: unknown) => {
          request.log.error({ err }, 'ingest: could not load ssh-failed rule');
          return {};
        },
      );
      const context = await loadEventContext(deps, request.log);
      const result = await recordEvents(
        deps.db,
        deps.serverId,
        parsed.data.events,
        now,
        param(rules, 'ssh-failed', 'windowMin'),
        context,
      );
      const cameBack = await repairsCameBack(deps.db, deps.serverId, result.reopened, now).catch(
        (err: unknown) => {
          request.log.error({ err }, 'repairs: could not mark the repairs that came back');
          return [];
        },
      );
      deps.snapshots?.schedule(
        [...result.newProblems, ...result.reopened].flatMap((p) => (p.app === null ? [] : [{ id: p.id, app: p.app }])),
      );
      await raiseAlerts(deps.db, deps.serverId, eventAlerts({ ...result, cameBack }, rules), now, request.log);
      if (result.changedProblemIds.length > 0) deps.onChanged?.('problems');
      if (result.timelineAdded > 0) deps.onChanged?.('timeline');
      return reply.code(204).send();
    },
  );
}
