import { SetupTotpBodySchema, SetupUserBodySchema } from '@vigia/shared';
import { users } from '@vigia/db';
import { eq } from 'drizzle-orm';
import QRCode from 'qrcode';
import type { FastifyInstance } from 'fastify';
import { safeAudit } from '../audit/audit-request.ts';
import { deviceLabel } from '../auth/device-label.ts';
import { FirstUserError, insertFirstUser } from '../auth/first-user.ts';
import { hashPassword } from '../auth/password.ts';
import { COOKIE_OPTIONS, toInfo } from '../auth/routes.ts';
import { createSession } from '../auth/sessions.ts';
import { checkTotp, createTotpSecret, totpUri } from '../auth/totp.ts';
import { UsernameError, normalizeUsername } from '../auth/username.ts';
import { decrypt, encrypt } from '../security/crypto.ts';
import { sendSetupError } from './setup-errors.ts';
import { passWizardGate } from './setup-guard.ts';
import type { SetupDeps } from './setup-guard.ts';
import { SETUP_COOKIE, SETUP_COOKIE_OPTIONS } from './setup-session.ts';
import { readSetupState, saveSetupState } from './setup-store.ts';

const RATE_LIMIT = { max: 10, timeWindow: '1 minute' } as const;
const MAX_TOTP_TRIES = 5;

/** The user step and the authenticator step: the user only exists once the code is confirmed. */
export function registerAccountRoutes(app: FastifyInstance, deps: SetupDeps): void {
  const { db, serverId, config, clock } = deps;
  const auditDeps = { db, serverId, now: clock, log: app.log };
  const bad = { error: 'bad_request' };

  app.post('/api/setup/user', { config: { rateLimit: RATE_LIMIT } }, async (request, reply) => {
    if (!(await passWizardGate(deps, request, reply))) return reply;
    const body = SetupUserBodySchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(bad);
    let username: string;
    try {
      username = normalizeUsername(body.data.username);
    } catch (err) {
      if (err instanceof UsernameError) return reply.code(400).send(bad);
      throw err;
    }
    await saveSetupState(db, serverId, {
      pendingUser: {
        username,
        passwordHash: await hashPassword(body.data.password),
        totpSecretEnc: encrypt(createTotpSecret(), config.masterKey),
      },
    });
    return { ok: true };
  });

  app.get('/api/setup/totp', async (request, reply) => {
    if (!(await passWizardGate(deps, request, reply))) return reply;
    const pending = (await readSetupState(db, serverId))?.pendingUser;
    if (!pending) return sendSetupError(reply, 'SETUP_USER_MISSING');
    const secret = decrypt(pending.totpSecretEnc, config.masterKey);
    const qrSvg = await QRCode.toString(totpUri(secret, pending.username), { type: 'svg' });
    return { qrSvg, secret };
  });

  app.post('/api/setup/totp', { config: { rateLimit: RATE_LIMIT } }, async (request, reply) => {
    if (!(await passWizardGate(deps, request, reply))) return reply;
    const body = SetupTotpBodySchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(bad);
    const pending = (await readSetupState(db, serverId))?.pendingUser;
    if (!pending) return sendSetupError(reply, 'SETUP_USER_MISSING');
    const now = clock();
    const secret = decrypt(pending.totpSecretEnc, config.masterKey);
    const check = checkTotp(secret, body.data.code, now, null);
    if (!check.ok) {
      const tries = (pending.totpTries ?? 0) + 1;
      // After too many wrong codes the half-made user is dropped; the person starts the user step again.
      await saveSetupState(db, serverId, {
        pendingUser: tries >= MAX_TOTP_TRIES ? null : { ...pending, totpTries: tries },
      });
      return sendSetupError(reply, 'SETUP_TOTP_INVALID');
    }
    try {
      await insertFirstUser(db, config.masterKey, {
        username: pending.username,
        passwordHash: pending.passwordHash,
        totpSecret: secret,
        step: check.step,
      });
    } catch (err) {
      if (err instanceof FirstUserError) return sendSetupError(reply, 'SETUP_ALREADY_DONE');
      throw err;
    }
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.username, pending.username));
    if (!user) throw new Error('setup: SETUP_USER_MISSING the new user was not found after the insert');
    await saveSetupState(db, serverId, {
      userCreatedAt: new Date(now),
      pendingUser: null,
      sessionHash: null,
      sessionExpiresAt: null,
    });
    const session = await createSession(db, user.id, now, {
      ip: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
    void reply.setCookie(config.sessionCookieName, session.token, COOKIE_OPTIONS);
    void reply.clearCookie(SETUP_COOKIE, SETUP_COOKIE_OPTIONS);
    await safeAudit(auditDeps, {
      actor: pending.username,
      device: deviceLabel(request.headers['user-agent']),
      event: 'login.ok',
      target: null,
      detail: {},
      result: 'ok',
    });
    return toInfo({ username: pending.username, ...session });
  });
}
