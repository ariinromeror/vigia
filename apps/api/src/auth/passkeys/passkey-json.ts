import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';
import type { PasskeyAssertion, PasskeyRegistration } from '@vigia/shared';

// The checked body has `undefined` where the library wants the key missing; these two drop it.

export function registrationJson(input: PasskeyRegistration): RegistrationResponseJSON {
  const { transports, ...rest } = input.response;
  return { ...input, response: { ...rest, ...(transports ? { transports } : {}) } };
}

export function assertionJson(input: PasskeyAssertion): AuthenticationResponseJSON {
  const { userHandle, ...rest } = input.response;
  return { ...input, response: { ...rest, ...(userHandle ? { userHandle } : {}) } };
}
