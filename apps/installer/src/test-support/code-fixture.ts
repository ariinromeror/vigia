import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTotpSecret } from '@vigia/shared/totp';
import { Secret, TOTP } from 'otpauth';
import type { CodeState } from '../code/code-state.ts';

export const NOW = 1_700_000_000_000;

export function codeAt(secret: string, timestamp: number): string {
  return new TOTP({ secret: Secret.fromBase32(secret), algorithm: 'SHA1', digits: 6, period: 30 }).generate({ timestamp });
}

/** A 6-digit code that is none of the codes valid around `timestamp`. */
export function wrongCodeAt(secret: string, timestamp: number): string {
  const valid = [-30_000, 0, 30_000].map((offset) => codeAt(secret, timestamp + offset));
  const wrong = ['000000', '111111', '222222', '333333'].find((code) => !valid.includes(code));
  return wrong ?? '444444';
}

export const CONFIRMED_STATE: CodeState = { version: 1, confirmed: true, lastStep: null, failures: 0, lockedUntil: null };

/** A temporary folder with an enrolled key, as the server would have it. */
export function enrolled(state: CodeState = CONFIRMED_STATE) {
  const dir = mkdtempSync(join(tmpdir(), 'vigia-installer-'));
  const secret = createTotpSecret();
  const keyPath = join(dir, 'code.key');
  const statePath = join(dir, 'code-state.json');
  writeFileSync(keyPath, `${secret}\n`, { mode: 0o600 });
  writeFileSync(statePath, JSON.stringify(state), { mode: 0o600 });
  return { dir, secret, keyPath, statePath };
}
