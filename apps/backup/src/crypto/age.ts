import type { RunCommand } from '../exec/run-command.ts';
import { BackupError } from '../errors.ts';

/** Encrypts `path` for the public recipient into `<path>.age` and returns that path. */
export async function encryptFile(run: RunCommand, path: string, recipient: string): Promise<string> {
  const out = `${path}.age`;
  const r = await run('age', ['-r', recipient, '-o', out, path]);
  if (r.code !== 0) throw new BackupError('BACKUP_ENCRYPT_FAILED', `age encrypt exited ${String(r.code)}: ${r.stderr}`);
  return out;
}

/**
 * Decrypts with a private identity passed through the child's stdin (`-i -`).
 * The identity is never put in arguments, files or error messages.
 */
export async function decryptFile(run: RunCommand, encPath: string, outPath: string, identity: string): Promise<void> {
  const r = await run('age', ['-d', '-i', '-', '-o', outPath, encPath], { stdin: identity });
  if (r.code !== 0) throw new BackupError('RESTORE_DECRYPT_FAILED', `age decrypt exited ${String(r.code)}: ${r.stderr}`);
}
