import type { Db } from '@vigia/db';
import { hashSetupCode, newSetupCode } from './setup-code.ts';
import { CODE_TTL_MS, saveSetupState } from './setup-store.ts';

/** Makes a fresh one-use code. Old tries, wizard session and half-made user are wiped. */
export async function issueSetupCode(
  db: Db,
  serverId: string,
  nowMs: number,
): Promise<{ code: string; expiresAt: Date }> {
  const code = newSetupCode();
  const expiresAt = new Date(nowMs + CODE_TTL_MS);
  await saveSetupState(db, serverId, {
    codeHash: hashSetupCode(code),
    codeExpiresAt: expiresAt,
    failedTries: 0,
    sessionHash: null,
    sessionExpiresAt: null,
    pendingUser: null,
  });
  return { code, expiresAt };
}
