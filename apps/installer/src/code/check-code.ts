import { readFileSync } from 'node:fs';
import { checkTotp } from '@vigia/shared/totp';
import { InstallerError } from '../errors.ts';
import { readCodeState, writeCodeState } from './code-state.ts';

export const MAX_FAILURES = 5;
export const LOCK_MS = 15 * 60_000;

/** The installer's own key: root only, the API never sees it. An empty or short key counts as none. */
function readKey(path: string): string {
  let text: string;
  try {
    text = readFileSync(path, 'utf8').trim();
  } catch (error) {
    const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
    throw new InstallerError(missing ? 'CODE_NOT_ENROLLED' : 'CODE_STATE_UNREADABLE');
  }
  if (!/^[A-Z2-7]{32,}$/.test(text)) throw new InstallerError('CODE_NOT_ENROLLED');
  return text;
}

const locked = (until: number) => new InstallerError('CODE_LOCKED', { lockedUntil: new Date(until).toISOString() });

export function checkCode(input: { code: string | undefined; now: number; keyPath: string; statePath: string }): void {
  const { code, now, keyPath, statePath } = input;
  const secret = readKey(keyPath);
  const state = readCodeState(statePath);
  if (!state.confirmed) throw new InstallerError('CODE_NOT_ENROLLED');
  if (state.lockedUntil !== null && now < state.lockedUntil) throw locked(state.lockedUntil);

  const failures = (state.lockedUntil === null ? state.failures : 0) + 1;
  const lockedUntil = failures >= MAX_FAILURES ? now + LOCK_MS : null;
  // Counted before comparing: killing the job half way still costs a try.
  writeCodeState(statePath, { ...state, failures, lockedUntil });

  const result = checkTotp(secret, code ?? '', now, state.lastStep);
  if (result.ok) {
    writeCodeState(statePath, { ...state, lastStep: result.step, failures: 0, lockedUntil: null });
    return;
  }
  if (lockedUntil === null) throw new InstallerError('CODE_WRONG', { triesLeft: MAX_FAILURES - failures });
  process.stderr.write('<3>INSTALLER_CODE_LOCKED\n');
  throw locked(lockedUntil);
}
