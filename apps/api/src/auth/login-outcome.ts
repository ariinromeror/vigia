import type { SessionInfo } from '@vigia/shared';
import type { Db } from '@vigia/db';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AuditDeps } from '../audit/audit-request.ts';
import { safeAudit } from '../audit/audit-request.ts';
import type { Config } from '../config.ts';
import { deviceLabel } from './device-label.ts';
import { createLoginAlerts } from './login-alerts.ts';
import {
  DEVICE_COOKIE,
  DEVICE_COOKIE_MAX_AGE_S,
  deviceSubject,
  rememberPanelDevice,
} from './panel-devices.ts';
import { COOKIE_OPTIONS, sessionCookieOptions, toInfo } from './session-cookie.ts';
import { createSession } from './sessions.ts';

export interface LoginOutcome {
  /** Session row and cookie, audit line, device cookie and alerts: the same for every way in. */
  succeed: (
    request: FastifyRequest,
    reply: FastifyReply,
    user: { userId: string; username: string; passkeyId?: string },
    nowMs: number,
  ) => Promise<SessionInfo>;
  fail: (request: FastifyRequest, nowMs: number) => Promise<void>;
}

export function createLoginOutcome(deps: {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
  log: AuditDeps['log'];
}): LoginOutcome {
  const { db, config } = deps;
  // One alert window for every way in, so password and passkey failures add up together.
  const alerts = createLoginAlerts({ db, serverId: deps.serverId });
  const auditDeps = { db, serverId: deps.serverId, now: deps.clock, log: deps.log };

  return {
    async succeed(request, reply, user, nowMs) {
      const userAgent = request.headers['user-agent'] ?? null;
      const session = await createSession(db, user.userId, nowMs, {
        ip: request.ip,
        userAgent,
        ...(user.passkeyId ? { passkeyId: user.passkeyId } : {}),
      });
      reply.setCookie(
        config.sessionCookieName,
        session.token,
        sessionCookieOptions(user.passkeyId ? 'passkey' : 'password'),
      );
      await safeAudit(auditDeps, {
        actor: user.username,
        device: deviceLabel(userAgent ?? undefined),
        event: 'login.ok',
        target: null,
        detail: user.passkeyId ? { method: 'passkey' } : {},
        result: 'ok',
      });
      let newDevice: string | null = null;
      try {
        const device = await rememberPanelDevice(
          db,
          deps.serverId,
          request.cookies[DEVICE_COOKIE],
          deviceLabel(userAgent ?? undefined),
          new Date(nowMs),
        );
        reply.setCookie(DEVICE_COOKIE, device.token, { ...COOKIE_OPTIONS, maxAge: DEVICE_COOKIE_MAX_AGE_S });
        if (device.isNew) newDevice = deviceSubject(device.token);
      } catch (err) {
        // The login stays good: only the new-device notice is lost.
        request.log.error({ err }, 'login: could not remember the device');
      }
      await alerts.onSuccess(userAgent, new Date(nowMs), request.log, newDevice);
      return toInfo({ username: user.username, ...session });
    },

    async fail(request, nowMs) {
      // The attempted user name is never stored: it could hold a typed password.
      await safeAudit(auditDeps, {
        actor: 'unknown',
        device: deviceLabel(request.headers['user-agent']),
        event: 'login.failed',
        target: null,
        detail: {},
        result: 'rejected',
      });
      await alerts.onFailure(new Date(nowMs), request.log);
    },
  };
}
