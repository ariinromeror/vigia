import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { InstallerError } from '../errors.ts';
import { writePrivateFile } from './write-private-file.ts';

export interface CodeState {
  version: 1;
  confirmed: boolean;
  lastStep: number | null;
  failures: number;
  lockedUntil: number | null;
}

const Stored = z.strictObject({
  version: z.literal(1),
  confirmed: z.boolean(),
  lastStep: z.int().nullable(),
  failures: z.int().min(0),
  lockedUntil: z.int().nullable(),
});

const NEVER_ENROLLED: CodeState = { version: 1, confirmed: false, lastStep: null, failures: 0, lockedUntil: null };

export function readCodeState(path: string): CodeState {
  try {
    return Stored.parse(JSON.parse(readFileSync(path, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { ...NEVER_ENROLLED };
    throw new InstallerError('CODE_STATE_UNREADABLE');
  }
}

export function writeCodeState(path: string, state: CodeState): void {
  try {
    writePrivateFile(path, JSON.stringify(state));
  } catch {
    // Without a saved state no code can be accepted.
    throw new InstallerError('CODE_STATE_UNREADABLE');
  }
}
