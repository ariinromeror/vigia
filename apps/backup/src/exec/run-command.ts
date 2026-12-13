import { spawn } from 'node:child_process';

export interface CommandResult {
  code: number;
  stderr: string;
}
export interface CommandOptions {
  /** Written to the child's stdin and closed; never put in arguments. */
  stdin?: string;
}
/** Runs an external program. Injected in tests so no real binary is needed. */
export type RunCommand = (
  cmd: string,
  args: string[],
  options?: CommandOptions,
) => Promise<CommandResult>;

/** Real implementation. A missing binary resolves with code 127, never throws. */
export const runCommand: RunCommand = (cmd, args, options = {}) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 4000) stderr += chunk.toString();
    });
    child.on('error', (err) => { resolve({ code: 127, stderr: `${cmd}: ${err.message}` }); });
    child.on('close', (code) => { resolve({ code: code ?? 1, stderr: stderr.trim() }); });
    child.stdin.on('error', () => undefined);
    child.stdin.end(options.stdin ?? '');
  });
