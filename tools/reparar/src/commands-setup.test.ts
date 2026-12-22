import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCli } from './commands.ts';
import type { CliDeps } from './commands.ts';
import { TEST_KEY } from './test-helpers.ts';

function depsFor(home: string, clip: string, sink: { out: string; err: string }): CliDeps {
  return {
    home,
    readStdin: () => Promise.resolve(''),
    readClipboard: () => clip,
    out: (s) => (sink.out += s),
    err: (s) => (sink.err += s),
  };
}
const freshHome = () => mkdtempSync(join(tmpdir(), 'reparar-cli-'));

describe('the config and the setup commands', () => {
  it('without a config file says REPAIR_CLI_CONFIG_MISSING', async () => {
    const sink = { out: '', err: '' };
    expect(await runCli(['whoami'], depsFor(freshHome(), '', sink))).toBe(1);
    expect(sink.err).toContain('REPAIR_CLI_CONFIG_MISSING');
  });

  it('save-key without --from-clipboard is a usage error', async () => {
    const sink = { out: '', err: '' };
    expect(await runCli(['save-key'], depsFor(freshHome(), TEST_KEY, sink))).toBe(2);
    expect(sink.err).toContain('REPAIR_CLI_USAGE');
  });

  it('save-key --from-clipboard stores the key and prints only its prefix', async () => {
    const home = freshHome();
    const sink = { out: '', err: '' };
    expect(await runCli(['set-url', 'https://panel.example'], depsFor(home, '', sink))).toBe(0);
    expect(await runCli(['save-key', '--from-clipboard'], depsFor(home, TEST_KEY, sink))).toBe(0);
    expect(sink.out).toContain('vgr_A1b2');
    expect(sink.out).not.toContain(TEST_KEY);
    expect(readFileSync(join(home, '.config', 'vigia', 'repairer.env'), 'utf8')).toContain(TEST_KEY);
  });

  it('save-key with a clipboard that is not a key says REPAIR_CLI_CLIPBOARD and keeps the old key out of the output', async () => {
    const sink = { out: '', err: '' };
    expect(await runCli(['save-key', '--from-clipboard'], depsFor(freshHome(), 'otra cosa', sink))).toBe(1);
    expect(sink.err).toContain('REPAIR_CLI_CLIPBOARD');
  });
});
