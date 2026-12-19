import { generateAuthenticationOptions } from '@simplewebauthn/server';
import { passkeys } from '@vigia/db';
import type { Db } from '@vigia/db';
import { PasskeyLoginInput } from '@vigia/shared';
import type { FastifyInstance } from 'fastify';
import type { Config } from '../../config.ts';
import type { LoginOutcome } from '../login-outcome.ts';
import type { ChallengeStore } from './challenge-store.ts';
import { LOGIN_CHALLENGE_OWNER, loginWithPasskey } from './login-passkey.ts';
import { PasskeyError, sendPasskeyError } from './passkey-errors.ts';
import { relyingParty } from './relying-party.ts';

export interface PasskeyLoginRoutesDeps {
  db: Db;
  config: Config;
  clock: () => number;
  challenges: ChallengeStore;
  outcome: LoginOutcome;
}

// The same limit as the password login: 10 tries a minute.
const LIMIT = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

/** Public routes: is there a key, ask for a challenge, answer it. */
export function registerPasskeyLoginRoutes(app: FastifyInstance, deps: PasskeyLoginRoutesDeps): void {
  const { db, config, clock, challenges, outcome } = deps;

  app.get('/api/auth/methods', LIMIT, async () => {
    const [any] = await db.select({ id: passkeys.id }).from(passkeys).limit(1);
    return { passkey: any !== undefined };
  });

  app.post('/api/auth/passkey/options', LIMIT, async (request, reply) => {
    try {
      const rp = relyingParty(config, request.headers.origin);
      const options = await generateAuthenticationOptions({ rpID: rp.id, userVerification: 'required' });
      challenges.issue(options.challenge, LOGIN_CHALLENGE_OWNER);
      return options;
    } catch (err) {
      return sendPasskeyError(err, reply);
    }
  });

  app.post('/api/auth/passkey/verify', LIMIT, async (request, reply) => {
    const body = PasskeyLoginInput.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: 'PASSKEY_INVALID' });
    const now = clock();
    try {
      const user = await loginWithPasskey(
        { db, config, clock, challenges, log: request.log },
        request.headers.origin,
        body.data.response,
      );
      return await reply.code(200).send(await outcome.succeed(request, reply, user, now));
    } catch (err) {
      if (err instanceof PasskeyError) {
        request.log.info({ code: err.code }, 'passkey: sign-in refused');
        await outcome.fail(request, now);
      }
      return sendPasskeyError(err, reply);
    }
  });
}
