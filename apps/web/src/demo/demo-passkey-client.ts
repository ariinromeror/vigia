import type { PasskeyClient } from '../passkeys/passkey-client.ts';

/** The demo never asks the device: it says yes at once. Only main-demo.tsx installs it. */
export const demoPasskeyClient: PasskeyClient = {
  supported: () => true,
  create: () => Promise.resolve({ demo: true }),
  get: () => Promise.resolve({ demo: true }),
};
