import { ActionRequestSchema, AppNameSchema } from '@vigia/shared';
import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import { deviceLabel } from '../auth/device-label.ts';
import { requireSession } from '../auth/require-session.ts';
import type { Config } from '../config.ts';
import { GatekeeperUnavailableError } from '../gatekeeper-client/index.ts';
import { ActionError } from './action-errors.ts';
import { createCodeLock } from './code-lock.ts';
import type { CodeLock } from './code-lock.ts';
import { runAction } from './run-action.ts';
import type { RunActionDeps } from './run-action.ts';

/** 6 actions a minute per session; the key is the session, so a second phone does not share the count. */
const RATE_LIMIT = {
  max: 6,
  timeWindow: '1 minute',
  hook: 'preHandler',
  keyGenerator: (request: { session?: { tokenHash: string } | null; ip: string }) =>
    request.session?.tokenHash ?? request.ip,
  errorResponseBuilder: (_request: unknown, context: { ttl: number }) => ({
    statusCode: 429,
    error: 'ACTION_RATE_LIMITED',
    retryAfterSeconds: Math.ceil(context.ttl / 1000),
  }),
} as const;

/** POST /api/apps/:name/actions: restart, stop or start one app, always with a fresh 6-digit code. */
export function registerActionsRoutes(
  app: FastifyInstance,
  deps: { db: Db; serverId: string; config: Config; clock: () => number; lock?: CodeLock },
): void {
  const { config } = deps;
  const run: RunActionDeps = {
    db: deps.db,
    serverId: deps.serverId,
    masterKey: config.masterKey,
    gatekeeper: () => {
      if (config.gatekeeperUrl === undefined || config.gatekeeperSecret === undefined) {
        throw new GatekeeperUnavailableError('gatekeeper is not configured (url or secret missing)');
      }
      return { url: config.gatekeeperUrl, secret: config.gatekeeperSecret };
    },
    lock: deps.lock ?? createCodeLock(),
    now: deps.clock,
    log: app.log,
  };

  app.post(
    '/api/apps/:name/actions',
    { preHandler: requireSession, config: { rateLimit: RATE_LIMIT } },
    async (request, reply) => {
      const { name } = request.params as { name: string };
      const body = ActionRequestSchema.safeParse(request.body);
      if (!body.success || !AppNameSchema.safeParse(name).success || !request.session) {
        return reply.code(400).send({ error: 'ACTION_BAD_REQUEST' });
      }
      try {
        const result = await runAction(run, {
          user: request.session.username,
          userId: request.session.userId,
          device: deviceLabel(request.headers['user-agent']),
          app: name,
          action: body.data.action,
          code: body.data.code,
        });
        return await reply.code(200).send(result);
      } catch (err) {
        if (err instanceof ActionError) return reply.code(err.status).send({ error: err.code });
        throw err;
      }
    },
  );
}
