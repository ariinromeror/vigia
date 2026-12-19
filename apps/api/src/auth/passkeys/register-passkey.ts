import { generateRegistrationOptions, verifyRegistrationResponse } from '@simplewebauthn/server';
import type { PasskeyCreateInput } from '@vigia/shared';
import type { CodeLock } from '../../actions/code-lock.ts';
import type { AuditDeps } from '../../audit/audit-request.ts';
import type { Config } from '../../config.ts';
import { confirmSecurityCode } from '../confirm-security-code.ts';
import type { SessionContext } from '../sessions.ts';
import type { ChallengeStore } from './challenge-store.ts';
import { PasskeyError } from './passkey-errors.ts';
import { registrationJson } from './passkey-json.ts';
import { insertPasskey, listPasskeys } from './passkey-store.ts';
import type { PasskeyRow } from './passkey-store.ts';
import { relyingParty } from './relying-party.ts';

/** Same list when asking and when checking: EdDSA, ES256 and RS256. */
export const PASSKEY_ALGORITHMS = [-8, -7, -257];

/** The audit log writer plus `info`: a refused key is news, not a fault. */
export type PasskeyLog = AuditDeps['log'] & { info: (obj: object, msg: string) => void };

export interface RegisterDeps extends Omit<AuditDeps, 'log'> {
  log: PasskeyLog;
  config: Config;
  challenges: ChallengeStore;
  lock: CodeLock;
}

type Who = { session: SessionContext; headers: Record<string, string | string[] | undefined> };

/** The challenge belongs to the session that typed the code. */
const owner = (session: SessionContext) => `register:${session.tokenHash}`;

/** A bad address is a refused sign-up (400), never a 401: the web would close the session. */
function addressOf(config: Config, origin: string | undefined) {
  try {
    return relyingParty(config, origin);
  } catch (err) {
    if (err instanceof PasskeyError) throw new PasskeyError('PASSKEY_NOT_SAVED', err.message, { cause: err });
    throw err;
  }
}

/** Checks the 6-digit code, then asks the device to make a key. */
export async function registrationOptions(deps: RegisterDeps, who: Who, origin: string | undefined, code: string) {
  const rp = addressOf(deps.config, origin);
  // Read first: if this fails, the one-time code is not spent.
  const existing = await listPasskeys(deps.db, who.session.userId);
  await confirmSecurityCode({ ...deps, masterKey: deps.config.masterKey }, who, code);
  const options = await generateRegistrationOptions({
    rpName: 'Vigía',
    rpID: rp.id,
    userName: who.session.username,
    userID: new TextEncoder().encode(who.session.userId),
    attestationType: 'none',
    excludeCredentials: existing.map((k) => ({ id: k.credentialId, transports: k.transports })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    supportedAlgorithmIDs: PASSKEY_ALGORITHMS,
  });
  deps.challenges.issue(options.challenge, owner(who.session));
  return options;
}

/** Checks the device's answer, with the person's check required, and saves the key. */
export async function registerPasskey(
  deps: RegisterDeps,
  who: Who,
  origin: string | undefined,
  input: PasskeyCreateInput,
): Promise<PasskeyRow> {
  const rp = addressOf(deps.config, origin);
  let verified;
  try {
    verified = await verifyRegistrationResponse({
      response: registrationJson(input.response),
      expectedChallenge: (challenge) => deps.challenges.take(challenge, owner(who.session)),
      expectedOrigin: rp.origin,
      expectedRPID: rp.id,
      requireUserVerification: true,
      supportedAlgorithmIDs: PASSKEY_ALGORITHMS,
    });
  } catch (err) {
    deps.log.info({ err }, 'passkey: sign-up refused');
    throw new PasskeyError('PASSKEY_NOT_SAVED', 'passkey: the answer did not check out', { cause: err });
  }
  if (!verified.verified) throw new PasskeyError('PASSKEY_NOT_SAVED', 'passkey: the answer was not verified');
  const { credential } = verified.registrationInfo;
  return insertPasskey(deps.db, {
    serverId: deps.serverId,
    userId: who.session.userId,
    credentialId: credential.id,
    publicKey: Buffer.from(credential.publicKey).toString('base64url'),
    counter: credential.counter,
    transports: credential.transports ?? input.response.response.transports ?? [],
    label: input.label,
    createdAt: new Date(deps.now()),
  });
}
