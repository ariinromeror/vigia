import { LoginRequest } from '@vigia/shared';
import type { SessionInfo } from '@vigia/shared';
import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.ts';
import type { Db } from '@vigia/db';
import { auditRequest, safeAudit } from '../audit/audit-request.ts';
import { deviceLabel } from './device-label.ts';
import { attemptLogin } from './login.ts';
import { createLoginAlerts } from './login-alerts.ts';
import {
  DEVICE_COOKIE,
  DEVICE_COOKIE_MAX_AGE_S,
  deviceSubject,
  rememberPanelDevice,
} from './panel-devices.ts';
import { createSession, deleteSession } from './sessions.ts';
import type { SessionContext } from './sessions.ts';

export const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' } as const;

export function toInfo(s: Pick<SessionContext, 'username' | 'csrfToken' | 'expiresAt'>): SessionInfo {
  return { username: s.username, csrfToken: s.csrfToken, expiresAt: s.expiresAt.toISOString() };
}

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: { db: Db; serverId: string; config: Config; clock: () => number },
): void {
  const { db, config, clock } = deps;
  const alerts = createLoginAlerts({ db, serverId: deps.serverId });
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
        // The attempted user name is never stored: it could hold a typed password.
        await safeAudit(auditDeps, {
          actor: 'unknown',
          device: deviceLabel(request.headers['user-agent']),
          event: 'login.failed',
          target: null,
          detail: {},
          result: 'rejected',
        });
        await alerts.onFailure(new Date(now), request.log);
        return reply.code(401).send({ error: 'invalid_credentials' });
      }
      const session = await createSession(db, result.userId, now, {
        ip: request.ip,
        userAgent: request.headers['user-agent'] ?? null,
      });
      reply.setCookie(config.sessionCookieName, session.token, COOKIE_OPTIONS);
      await safeAudit(auditDeps, {
        actor: result.username,
        device: deviceLabel(request.headers['user-agent']),
        event: 'login.ok',
        target: null,
        detail: {},
        result: 'ok',
      });
      let newDevice: string | null = null;
      try {
        const device = await rememberPanelDevice(
          db,
          deps.serverId,
          request.cookies[DEVICE_COOKIE],
          deviceLabel(request.headers['user-agent']),
          new Date(now),
        );
        reply.setCookie(DEVICE_COOKIE, device.token, {
          ...COOKIE_OPTIONS,
          maxAge: DEVICE_COOKIE_MAX_AGE_S,
        });
        if (device.isNew) newDevice = deviceSubject(device.token);
      } catch (err) {
        // The login stays good: only the new-device notice is lost.
        request.log.error({ err }, 'login: could not remember the device');
      }
      await alerts.onSuccess(request.headers['user-agent'] ?? null, new Date(now), request.log, newDevice);
      return reply.code(200).send(toInfo({ username: result.username, ...session }));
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
    return reply.code(200).send(toInfo(request.session));
  });
}
