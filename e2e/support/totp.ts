import type { APIRequestContext } from '@playwright/test';
import { Secret, TOTP } from 'otpauth';
import { E2E_TOTP_SECRET } from './credentials.ts';

const STEP_MS = 30_000;

// The e2e server moves its clock forward one TOTP step after every successful login
// (see apps/api/src/e2e-server.ts), so each login needs the code of the next step.
export function codeForLogin(successfulLoginsSoFar: number): string {
  const totp = new TOTP({ secret: Secret.fromBase32(E2E_TOTP_SECRET), digits: 6, period: 30 });
  return totp.generate({ timestamp: Date.now() + successfulLoginsSoFar * STEP_MS });
}

/** The current code for any base32 secret (the wizard shows its own secret on screen). */
export function codeForSecret(secret: string): string {
  const totp = new TOTP({ secret: Secret.fromBase32(secret.replace(/\s/g, '')), digits: 6, period: 30 });
  return totp.generate();
}

/** The code for the e2e server's own clock, which moves one step after every code it accepts (e2e-server.ts). */
export async function codeFromServerClock(request: APIRequestContext): Promise<string> {
  const reply = await request.get('/api/e2e/clock');
  const { now } = (await reply.json()) as { now: number };
  const totp = new TOTP({ secret: Secret.fromBase32(E2E_TOTP_SECRET), digits: 6, period: 30 });
  return totp.generate({ timestamp: now });
}
