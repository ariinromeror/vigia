import { SecurityCodeInput } from '@vigia/shared';
import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import type { CodeLock } from '../actions/code-lock.ts';
import { auditRequest } from '../audit/audit-request.ts';
import type { Config } from '../config.ts';
import type { SessionRecheck } from '../live/session-recheck.ts';
import { closeOtherSessions } from './close-sessions.ts';
import { SecurityCodeError, confirmSecurityCode } from './confirm-security-code.ts';
import { requireSession } from './require-session.ts';

export interface CloseSessionsDeps {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
  lock: CodeLock;
  recheck: SessionRecheck;
}

/** Settings > access: close every session but this one. Needs the 6-digit code. */
export function registerCloseSessionsRoute(app: FastifyInstance, deps: CloseSessionsDeps): void {
  const audit = { ...deps, now: deps.clock, log: app.log };

  app.post('/api/sessions/close-others', { preHandler: requireSession }, async (request, reply) => {
    const body = SecurityCodeInput.safeParse(request.body);
    const session = request.session;
    if (!body.success || !session) return reply.code(400).send({ error: 'SESSIONS_INVALID' });
    try {
      const who = { session, headers: request.headers };
      await confirmSecurityCode({ ...audit, masterKey: deps.config.masterKey }, who, body.data.code);
    } catch (err) {
      if (err instanceof SecurityCodeError) return reply.code(err.status).send({ error: err.code });
      throw err;
    }
    const closed = await closeOtherSessions(deps.db, session.userId, session.tokenHash, deps.clock());
    // Open live sockets of the closed sessions look at themselves now, not at the next minute.
    deps.recheck.request();
    await auditRequest(audit, request, 'sessions.closed', { count: closed });
    return { closed };
  });
}
