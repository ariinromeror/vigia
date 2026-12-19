import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

/** The only door to the device's face / fingerprint check. The demo and the tests swap it. */
export interface PasskeyClient {
  supported: () => boolean;
  create: (options: unknown) => Promise<unknown>;
  get: (options: unknown) => Promise<unknown>;
}

const browserClient: PasskeyClient = {
  supported: () => browserSupportsWebAuthn(),
  create: (options) =>
    startRegistration({ optionsJSON: options as PublicKeyCredentialCreationOptionsJSON }),
  get: (options) =>
    startAuthentication({ optionsJSON: options as PublicKeyCredentialRequestOptionsJSON }),
};

let current: PasskeyClient = browserClient;

export function getPasskeyClient(): PasskeyClient {
  return current;
}

/** Only the demo entry and the tests call this. */
export function setPasskeyClient(next: PasskeyClient): void {
  current = next;
}
