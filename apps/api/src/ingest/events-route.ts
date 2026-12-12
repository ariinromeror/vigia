import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import { EventsBatch } from '@vigia/shared';
import type { Db } from '@vigia/db';
import { recordEvents } from '../problems/grouping/record-events.ts';
import { IngestError, sendIngestError } from './errors.ts';

const BODY_LIMIT = 512 * 1024;

export type ChangedTopic = 'problems' | 'timeline';

export interface EventsRouteDeps {
  db: Db;
  serverId: string;
  now: () => number;
  preHandler: preHandlerAsyncHookHandler;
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
      const result = await recordEvents(
        deps.db,
        deps.serverId,
        parsed.data.events,
        new Date(deps.now()),
      );
      if (result.changedProblemIds.length > 0) deps.onChanged?.('problems');
      if (result.timelineAdded > 0) deps.onChanged?.('timeline');
      return reply.code(204).send();
    },
  );
}
