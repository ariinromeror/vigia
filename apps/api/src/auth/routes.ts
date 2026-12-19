import { LoginRequest } from '@vigia/shared';
import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.ts';
import type { Db } from '@vigia/db';
import { auditRequest } from '../audit/audit-request.ts';
import { attemptLogin } from './login.ts';
import type { LoginOutcome } from './login-outcome.ts';
import { COOKIE_OPTIONS, sessionCookieOptions, toInfo } from './session-cookie.ts';
import { deleteSession } from './sessions.ts';

export { COOKIE_OPTIONS, sessionCookieOptions, toInfo } from './session-cookie.ts';

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: { db: Db; serverId: string; config: Config; clock: () => number; outcome: LoginOutcome },
): void {
  const { db, config, clock, outcome } = deps;
  const auditDeps = { db, serverId: deps.serverId, now: clock, log: app.log };

  app.post(
    '/api/auth/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const body = LoginRequest.safeParse(request.body);
      if (!body.success) return reply.code(400).send({ error: 'bad_request' });
      const now = clock();
      const result = await attemptLogin({ db, masterKey: config.masterKey, now }, body.data);
      if (!result.ok && result.reason === 'locked') {
        return reply
          .code(429)
          .send({ error: 'locked', retryAfterSeconds: result.retryAfterSeconds });
      }
      if (!result.ok) {
        await outcome.fail(request, now);
        return reply.code(401).send({ error: 'invalid_credentials' });
      }
      const info = await outcome.succeed(request, reply, { userId: result.userId, username: result.username }, now);
      return reply.code(200).send(info);
    },
  );

  app.post('/api/auth/logout', async (request, reply) => {
    if (request.session) {
      await deleteSession(db, request.session.tokenHash);
      await auditRequest(auditDeps, request, 'logout');
    }
    reply.clearCookie(config.sessionCookieName, COOKIE_OPTIONS);
    return reply.code(204).send();
  });

  app.get('/api/session', async (request, reply) => {
    if (!request.session) return reply.code(401).send({ error: 'unauthorized' });
    // A passkey cookie is renewed on every visit, so closing the app never costs the iPhone its sign-in.
    if (request.session.kind === 'passkey') {
      reply.setCookie(config.sessionCookieName, request.cookies[config.sessionCookieName] ?? '', sessionCookieOptions('passkey'));
    }
    return reply.code(200).send(toInfo(request.session));
  });
}
