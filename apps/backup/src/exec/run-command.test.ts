import { describe, expect, it } from 'vitest';
import { runCommand } from './run-command.ts';

describe('runCommand', () => {
  it('returns the exit code and stderr', async () => {
    const r = await runCommand('sh', ['-c', 'echo boom >&2; exit 3']);
    expect(r).toEqual({ code: 3, stderr: 'boom' });
  });

  it('feeds stdin to the child', async () => {
    const r = await runCommand('sh', ['-c', 'read x; test "$x" = secret'], { stdin: 'secret\n' });
    expect(r.code).toBe(0);
  });

  it('reports a missing binary as code 127', async () => {
    const r = await runCommand('definitely-not-a-binary', []);
    expect(r.code).toBe(127);
    expect(r.stderr).toContain('definitely-not-a-binary');
  });
});
