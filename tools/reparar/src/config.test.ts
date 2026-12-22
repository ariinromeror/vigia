import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { configPath, loadConfig } from './config.ts';
import { RepairCliError } from './errors.ts';
import { TEST_KEY, homeWithConfig } from './test-helpers.ts';

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    if (err instanceof RepairCliError) return err.code;
    throw err;
  }
  return 'NO_ERROR';
}

describe('loadConfig', () => {
  it('reads the address and the key from a safe file', () => {
    const home = homeWithConfig('https://panel.example');
    expect(loadConfig(home)).toEqual({ url: 'https://panel.example', key: TEST_KEY });
  });

  it('says REPAIR_CLI_CONFIG_MISSING when there is no file', () => {
    const home = mkdtempSync(join(tmpdir(), 'reparar-empty-'));
    expect(codeOf(() => loadConfig(home))).toBe('REPAIR_CLI_CONFIG_MISSING');
  });

  it('says REPAIR_CLI_CONFIG_MISSING when the file has no key', () => {
    const home = homeWithConfig('https://panel.example');
    writeFileSync(configPath(home), 'VIGIA_URL=https://panel.example\n', { mode: 0o600 });
    expect(codeOf(() => loadConfig(home))).toBe('REPAIR_CLI_CONFIG_MISSING');
  });

  it('refuses a file others can read (644) and says the command to fix it', () => {
    const home = homeWithConfig('https://panel.example');
    chmodSync(configPath(home), 0o644);
    expect(codeOf(() => loadConfig(home))).toBe('REPAIR_CLI_CONFIG_UNSAFE');
    try {
      loadConfig(home);
    } catch (err) {
      expect(String(err)).toContain('chmod 600');
      expect(String(err)).not.toContain(TEST_KEY);
    }
  });

  it('refuses a folder others can enter (755)', () => {
    const home = homeWithConfig('https://panel.example');
    chmodSync(join(home, '.config', 'vigia'), 0o755);
    expect(codeOf(() => loadConfig(home))).toBe('REPAIR_CLI_CONFIG_UNSAFE');
  });

  it('ignores comments and blank lines', () => {
    const home = mkdtempSync(join(tmpdir(), 'reparar-comments-'));
    mkdirSync(join(home, '.config', 'vigia'), { recursive: true, mode: 0o700 });
    writeFileSync(configPath(home), `# note\n\nVIGIA_URL=https://p.example/\nVIGIA_REPAIRER_KEY=${TEST_KEY}\n`, { mode: 0o600 });
    expect(loadConfig(home).url).toBe('https://p.example');
  });
});
