import { UnlockBodySchema } from '@vigia/shared';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { safeEqual } from '../security/csrf.ts';
import { hashSetupCode } from './setup-code.ts';
import { sendSetupError } from './setup-errors.ts';
import type { SetupDeps } from './setup-guard.ts';
import { SETUP_COOKIE, SETUP_COOKIE_OPTIONS, createSetupSession } from './setup-session.ts';
import { MAX_TRIES, bumpFailedTries, loadPhase, readSetupState, saveSetupState } from './setup-store.ts';

const RATE_LIMIT = { max: 15, timeWindow: '1 minute' } as const;

export function registerUnlockRoute(app: FastifyInstance, deps: SetupDeps): void {
  const { db, serverId, clock } = deps;

  /** Wrong try: counts it, and burns the code on the last one. */
  async function refuseWrongCode(reply: FastifyReply): Promise<FastifyReply> {
    if ((await bumpFailedTries(db, serverId)) >= MAX_TRIES) {
      await saveSetupState(db, serverId, { codeHash: null });
      return sendSetupError(reply, 'SETUP_CODE_BURNED');
    }
    return sendSetupError(reply, 'SETUP_CODE_INVALID');
  }

  app.post('/api/setup/unlock', { config: { rateLimit: RATE_LIMIT } }, async (request, reply) => {
    const body = UnlockBodySchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: 'bad_request' });
    const phase = await loadPhase(db, serverId, clock());
    if (phase === 'done' || phase === 'finishing') return sendSetupError(reply, 'SETUP_ALREADY_DONE');
    const row = await readSetupState(db, serverId);
    if (!row?.codeHash || !row.codeExpiresAt) {
      return sendSetupError(reply, row && row.failedTries >= MAX_TRIES ? 'SETUP_CODE_BURNED' : 'SETUP_CODE_INVALID');
    }
    if (row.failedTries >= MAX_TRIES) return sendSetupError(reply, 'SETUP_CODE_BURNED');
    if (row.codeExpiresAt.getTime() <= clock()) return sendSetupError(reply, 'SETUP_CODE_EXPIRED');
    if (!safeEqual(row.codeHash, hashSetupCode(body.data.code))) return refuseWrongCode(reply);
    // The code works once: spend it, and the new session replaces any earlier one.
    await saveSetupState(db, serverId, { codeHash: null, codeExpiresAt: null, failedTries: 0 });
    const token = await createSetupSession(db, serverId, clock());
    void reply.setCookie(SETUP_COOKIE, token, SETUP_COOKIE_OPTIONS);
    return { phase: 'open' };
  });
}
