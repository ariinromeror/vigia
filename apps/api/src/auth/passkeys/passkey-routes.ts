import { PasskeyCreateInput, SecurityCodeInput } from '@vigia/shared';
import { z } from 'zod';
import type { Db } from '@vigia/db';
import type { FastifyInstance } from 'fastify';
import type { CodeLock } from '../../actions/code-lock.ts';
import { auditRequest } from '../../audit/audit-request.ts';
import type { Config } from '../../config.ts';
import type { SessionRecheck } from '../../live/session-recheck.ts';
import { COOKIE_OPTIONS } from '../session-cookie.ts';
import { requireSession } from '../require-session.ts';
import type { ChallengeStore } from './challenge-store.ts';
import { PasskeyError, sendPasskeyError } from './passkey-errors.ts';
import { deletePasskey, findPasskey, listPasskeys, toPasskeyView } from './passkey-store.ts';
import { registerPasskey, registrationOptions } from './register-passkey.ts';

export interface PasskeyRoutesDeps {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
  lock: CodeLock;
  challenges: ChallengeStore;
  recheck: SessionRecheck;
}

/** Settings > face or fingerprint: add a key (with a code), list them, remove one. Needs a session. */
export function registerPasskeyRoutes(app: FastifyInstance, deps: PasskeyRoutesDeps): void {
  const register = { ...deps, now: deps.clock, log: app.log };
  const guard = { preHandler: requireSession };

  app.post('/api/passkeys/options', guard, async (request, reply) => {
    const body = SecurityCodeInput.safeParse(request.body);
    if (!body.success || !request.session) return reply.code(400).send({ error: 'PASSKEY_INVALID' });
    try {
      const who = { session: request.session, headers: request.headers };
      return await registrationOptions(register, who, request.headers.origin, body.data.code);
    } catch (err) {
      return sendPasskeyError(err, reply);
    }
  });

  app.post('/api/passkeys', guard, async (request, reply) => {
    const body = PasskeyCreateInput.safeParse(request.body);
    if (!body.success || !request.session) return reply.code(400).send({ error: 'PASSKEY_INVALID' });
    try {
      const who = { session: request.session, headers: request.headers };
      const row = await registerPasskey(register, who, request.headers.origin, body.data);
      await auditRequest(register, request, 'passkey.added', { label: row.label });
      return await reply.code(201).send(toPasskeyView(row, null));
    } catch (err) {
      return sendPasskeyError(err, reply);
    }
  });

  app.get('/api/passkeys', guard, async (request) => {
    const session = request.session;
    if (!session) return { items: [] };
    const rows = await listPasskeys(deps.db, session.userId);
    return { items: rows.map((row) => toPasskeyView(row, session.passkeyId)) };
  });

  // Removing needs no code: it only takes access away, like removing a phone from the alerts.
  app.delete('/api/passkeys/:id', guard, async (request, reply) => {
    const { id } = request.params as { id: string };
    const session = request.session;
    if (!session) return reply.code(401).send({ error: 'AUTH_REQUIRED' });
    try {
      const row = z.uuid().safeParse(id).success ? await findPasskey(deps.db, session.userId, id) : null;
      if (!row) throw new PasskeyError('PASSKEY_NOT_FOUND', `passkey ${id} does not exist`);
      // The sessions of this key go with it (ON DELETE CASCADE).
      await deletePasskey(deps.db, row.id);
      await auditRequest(register, request, 'passkey.removed', { label: row.label });
      deps.recheck.request();
      if (row.id === session.passkeyId) reply.clearCookie(deps.config.sessionCookieName, COOKIE_OPTIONS);
      return await reply.code(204).send();
    } catch (err) {
      return sendPasskeyError(err, reply);
    }
  });
}
