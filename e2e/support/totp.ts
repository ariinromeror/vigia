import { Secret, TOTP } from 'otpauth';
import { E2E_TOTP_SECRET } from './credentials.ts';

const STEP_MS = 30_000;

// The e2e server moves its clock forward one TOTP step after every successful login
// (see apps/api/src/e2e-server.ts), so each login needs the code of the next step.
export function codeForLogin(successfulLoginsSoFar: number): string {
  const totp = new TOTP({ secret: Secret.fromBase32(E2E_TOTP_SECRET), digits: 6, period: 30 });
  return totp.generate({ timestamp: Date.now() + successfulLoginsSoFar * STEP_MS });
}
