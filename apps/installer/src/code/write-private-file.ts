import { closeSync, fchmodSync, fsyncSync, openSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

function syncAndClose(file: number): void {
  try {
    fsyncSync(file);
  } finally {
    closeSync(file);
  }
}

/** Temporary file, fsync, rename, fsync of the folder: a power cut leaves the old content or the new one. */
export function writePrivateFile(path: string, content: string): void {
  const temporary = `${path}.tmp`;
  const file = openSync(temporary, 'w', 0o600);
  try {
    fchmodSync(file, 0o600);
    writeFileSync(file, content);
  } finally {
    syncAndClose(file);
  }
  renameSync(temporary, path);
  syncAndClose(openSync(dirname(path), 'r'));
}
