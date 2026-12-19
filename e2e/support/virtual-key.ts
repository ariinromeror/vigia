import type { BrowserContext, CDPSession, Page } from '@playwright/test';

export interface VirtualKey {
  /** false makes the next face check fail, like a face that does not match. */
  setVerified: (verified: boolean) => Promise<void>;
  remove: () => Promise<void>;
}

/** A device with a face for the page: a virtual authenticator over the DevTools protocol. */
export async function addVirtualKey(page: Page, context: BrowserContext): Promise<VirtualKey> {
  const client: CDPSession = await context.newCDPSession(page);
  await client.send('WebAuthn.enable');
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return {
    setVerified: async (verified) => {
      await client.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: verified });
    },
    remove: async () => {
      await client.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
      await client.send('WebAuthn.disable');
    },
  };
}
