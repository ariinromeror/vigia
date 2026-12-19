import { verifyAuthenticationResponse } from '@simplewebauthn/server';
import { passkeys, users } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { PasskeyAssertion } from '@vigia/shared';
import { eq, sql } from 'drizzle-orm';
import type { Config } from '../../config.ts';
import type { ChallengeStore } from './challenge-store.ts';
import { PasskeyError } from './passkey-errors.ts';
import { assertionJson } from './passkey-json.ts';
import { findPasskeyByCredential } from './passkey-store.ts';
import type { PasskeyLog } from './register-passkey.ts';
import { relyingParty } from './relying-party.ts';

/** Sign-in challenges belong to nobody yet: only the 5 minutes and the single use protect them. */
export const LOGIN_CHALLENGE_OWNER = 'login';

export interface LoginPasskeyDeps {
  db: Db;
  config: Config;
  clock: () => number;
  challenges: ChallengeStore;
  log: PasskeyLog;
}

/**
 * Checks the key's answer: known key, our challenge once, our address, the person checked, a
 * signature that fits and a counter that did not go back. Throws PASSKEY_UNKNOWN or
 * PASSKEY_REJECTED; any other failure is a real fault.
 */
export async function loginWithPasskey(
  deps: LoginPasskeyDeps,
  origin: string | undefined,
  assertion: PasskeyAssertion,
): Promise<{ userId: string; username: string; passkeyId: string }> {
  const rp = relyingParty(deps.config, origin);
  const key = await findPasskeyByCredential(deps.db, assertion.id);
  if (!key) throw new PasskeyError('PASSKEY_UNKNOWN', 'passkey: this key is not registered here');
  let verified;
  try {
    verified = await verifyAuthenticationResponse({
      response: assertionJson(assertion),
      expectedChallenge: (challenge) => deps.challenges.take(challenge, LOGIN_CHALLENGE_OWNER),
      expectedOrigin: rp.origin,
      expectedRPID: rp.id,
      requireUserVerification: true,
      credential: {
        id: key.credentialId,
        publicKey: Buffer.from(key.publicKey, 'base64url'),
        counter: key.counter,
        transports: key.transports,
      },
    });
  } catch (err) {
    deps.log.info({ err }, 'passkey: sign-in refused');
    throw new PasskeyError('PASSKEY_REJECTED', 'passkey: the answer did not check out', { cause: err });
  }
  if (!verified.verified) throw new PasskeyError('PASSKEY_REJECTED', 'passkey: the answer was not verified');
  const [user] = await deps.db.select().from(users).where(eq(users.id, key.userId));
  if (!user) throw new PasskeyError('PASSKEY_UNKNOWN', 'passkey: the key has no user');
  await deps.db
    .update(passkeys)
    .set({ counter: sql`greatest(${passkeys.counter}, ${verified.authenticationInfo.newCounter})`, lastUsedAt: new Date(deps.clock()) })
    .where(eq(passkeys.id, key.id));
  return { userId: user.id, username: user.username, passkeyId: key.id };
}
