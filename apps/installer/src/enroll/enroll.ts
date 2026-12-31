import { existsSync, readFileSync, rmSync } from 'node:fs';
import { checkTotp, createTotpSecret, totpUri } from '@vigia/shared/totp';
import QRCode from 'qrcode';
import { z } from 'zod';
import { MAX_FAILURES } from '../code/check-code.ts';
import { readCodeState, writeCodeState } from '../code/code-state.ts';
import { writePrivateFile } from '../code/write-private-file.ts';

/** How the entry shows up in the owner's authenticator app: «Vigía instalar», servidor. */
const ISSUER = 'Vigía instalar';
const LABEL = 'servidor';

export interface KeyPaths {
  key: string;
  state: string;
}

/** The key being enrolled. It opens nothing until a code made with it comes back. */
const Pending = z.strictObject({ secret: z.string().regex(/^[A-Z2-7]{32}$/), failures: z.int().min(0) });
type Pending = z.infer<typeof Pending>;

const pendingPath = (paths: KeyPaths) => `${paths.key}.new`;

function readPending(paths: KeyPaths): Pending | null {
  try {
    return Pending.parse(JSON.parse(readFileSync(pendingPath(paths), 'utf8')));
  } catch (error) {
    // Missing or damaged: either way the enrolment has to start again.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || error instanceof SyntaxError || error instanceof z.ZodError) return null;
    throw error;
  }
}

function writePending(paths: KeyPaths, pending: Pending): void {
  writePrivateFile(pendingPath(paths), JSON.stringify(pending));
}

export function discardEnrolment(paths: KeyPaths): void {
  rmSync(pendingPath(paths), { force: true });
}

/** Makes a new key beside the one in use and returns it as a QR image (PNG). */
export async function startEnrolment(paths: KeyPaths): Promise<Buffer> {
  const secret = createTotpSecret();
  writePending(paths, { secret, failures: 0 });
  return QRCode.toBuffer(totpUri(secret, LABEL, ISSUER), { scale: 6 });
}

export function confirmEnrolment(code: string, now: number, paths: KeyPaths): 'CONFIRMED' | 'WRONG' | 'DISCARDED' {
  const pending = readPending(paths);
  if (pending === null || pending.failures >= MAX_FAILURES) {
    discardEnrolment(paths);
    return 'DISCARDED';
  }
  const failures = pending.failures + 1;
  // Counted before comparing, as for the key in use.
  writePending(paths, { ...pending, failures });
  const result = checkTotp(pending.secret, code, now, null);
  if (!result.ok) {
    if (failures < MAX_FAILURES) return 'WRONG';
    discardEnrolment(paths);
    return 'DISCARDED';
  }
  // The state first and the key last: a cut in between leaves the old key working.
  writeCodeState(paths.state, { version: 1, confirmed: true, lastStep: result.step, failures: 0, lockedUntil: null });
  writePrivateFile(paths.key, `${pending.secret}\n`);
  discardEnrolment(paths);
  return 'CONFIRMED';
}

export function enrolmentStatus(paths: KeyPaths): 'NONE' | 'PENDING' | 'ENROLLED' {
  if (existsSync(pendingPath(paths))) return 'PENDING';
  return existsSync(paths.key) && readCodeState(paths.state).confirmed ? 'ENROLLED' : 'NONE';
}
