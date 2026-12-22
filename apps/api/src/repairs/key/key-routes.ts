import { raiseAlert } from '@vigia/db';
import type { Db } from '@vigia/db';
import { RepairerKeyCreateBody } from '@vigia/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ActionError } from '../../actions/action-errors.ts';
import type { CodeLock } from '../../actions/code-lock.ts';
import { auditFrom, auditRequest, safeAudit } from '../../audit/audit-request.ts';
import type { AuditDeps } from '../../audit/audit-request.ts';
import { requireSession } from '../../auth/require-session.ts';
import { verifyActionCode } from '../../auth/verify-action-code.ts';
import type { Config } from '../../config.ts';
import { createRepairerKey, listRepairerKeys, revokeRepairerKey } from './key-store.ts';

export interface KeyRoutesDeps {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
  lock: CodeLock;
}

/** 6 requests a minute per session, the same shape as the app actions. */
const RATE_LIMIT = {
  max: 6,
  timeWindow: '1 minute',
  hook: 'preHandler',
  keyGenerator: (request: { session?: { tokenHash: string } | null; ip: string }) =>
    request.session?.tokenHash ?? request.ip,
} as const;

const IdParam = z.object({ id: z.uuid() });

/**
 * Fresh 6-digit code before a key is made. Same protections as the app actions: a wrong code is audited
 * and counted, 5 in 10 minutes lock the user, a repeated code is a double tap and does not count.
 */
async function confirmCode(
  deps: KeyRoutesDeps,
  audit: AuditDeps,
  request: FastifyRequest,
  session: NonNullable<FastifyRequest['session']>,
  code: string,
): Promise<void> {
  const { userId } = session;
  if (deps.lock.isLocked(userId, deps.clock())) throw new ActionError('ACTION_CODE_LOCKED', 'codes are locked');
  const verdict = await verifyActionCode(
    { db: deps.db, masterKey: deps.config.masterKey, now: deps.clock() },
    userId,
    code,
  );
  if (verdict === 'ok') return;
  const line = { ...auditFrom(request), target: 'repairer-key', result: 'rejected' as const };
  await safeAudit(audit, { ...line, event: 'action.code-rejected', detail: { scope: 'repairer-key', reason: verdict } });
  if (verdict === 'invalid' && deps.lock.recordFailure(userId, deps.clock())) {
    await safeAudit(audit, { ...line, event: 'action.code-locked', detail: { scope: 'repairer-key' } });
    await raiseAlert(
      deps.db,
      deps.serverId,
      { rule: 'login-failed', subject: 'action-code', app: null, vars: {}, url: '/' },
      new Date(deps.clock()),
    ).catch((err: unknown) => {
      audit.log.error({ err }, 'repairer-key: alert failed');
    });
  }
  throw new ActionError(verdict === 'used' ? 'ACTION_CODE_USED' : 'ACTION_CODE_INVALID', `code is ${verdict}`);
}

/** Settings > Repairer key: make one (with a code), list them (prefix only), revoke one (no code needed). */
export function registerRepairerKeyRoutes(app: FastifyInstance, deps: KeyRoutesDeps): void {
  const { db, serverId } = deps;
  const audit: AuditDeps = { db, serverId, now: deps.clock, log: app.log };
  const guard = { preHandler: requireSession, config: { rateLimit: RATE_LIMIT } };
  const refuse = (reply: FastifyReply, err: unknown) => {
    if (err instanceof ActionError) return reply.code(err.status).send({ error: err.code });
    throw err;
  };

  app.get('/api/settings/repairer-keys', { preHandler: requireSession }, async () => ({
    items: await listRepairerKeys(db, serverId),
  }));

  app.post('/api/settings/repairer-keys', guard, async (request, reply) => {
    const body = RepairerKeyCreateBody.safeParse(request.body);
    if (!body.success || !request.session) return reply.code(400).send({ error: 'REPAIRER_KEY_BAD_REQUEST' });
    try {
      await confirmCode(deps, audit, request, request.session, body.data.code);
    } catch (err) {
      return refuse(reply, err);
    }
    const made = await createRepairerKey(db, serverId, request.session.userId, new Date(deps.clock()));
    await auditRequest(audit, request, 'repairer.key-created', { label: made.prefix }, made.prefix);
    return reply.code(201).header('Cache-Control', 'no-store').send(made);
  });

  app.delete('/api/settings/repairer-keys/:id', guard, async (request, reply) => {
    const params = IdParam.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'REPAIRER_KEY_BAD_REQUEST' });
    const shown = (await listRepairerKeys(db, serverId)).find((k) => k.id === params.data.id);
    const done = await revokeRepairerKey(db, serverId, params.data.id, new Date(deps.clock()));
    if (!done || !shown) return reply.code(404).send({ error: 'REPAIRER_KEY_NOT_FOUND' });
    await auditRequest(audit, request, 'repairer.key-revoked', { label: shown.prefix }, shown.prefix);
    return reply.code(204).send();
  });
}
