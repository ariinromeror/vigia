import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const installer = resolve(import.meta.dirname, '..', 'install.sh');

function install(home: string): void {
  execFileSync('bash', [installer], { env: { ...process.env, HOME: home }, stdio: 'pipe' });
}

describe('install.sh', () => {
  it('installs a skill without {{PROGRAM}} and the program path it names exists', () => {
    const home = mkdtempSync(join(tmpdir(), 'reparar-install-'));
    install(home);
    const text = readFileSync(join(home, '.claude', 'skills', 'reparar', 'SKILL.md'), 'utf8');
    expect(text).not.toContain('{{PROGRAM}}');
    const path = /node (\S+main\.ts) whoami|node (\S+main\.ts) queue/.exec(text)?.slice(1).find(Boolean);
    expect(path).toBeDefined();
    expect(existsSync(path ?? '')).toBe(true);
    expect(text.startsWith('---\nname: reparar\n')).toBe(true);
  });

  it('makes the config folder private (700)', () => {
    const home = mkdtempSync(join(tmpdir(), 'reparar-install-'));
    install(home);
    expect(statSync(join(home, '.config', 'vigia')).mode & 0o777).toBe(0o700);
  });

  it('can run twice and does not touch the key', () => {
    const home = mkdtempSync(join(tmpdir(), 'reparar-install-'));
    mkdirSync(join(home, '.config', 'vigia'), { recursive: true });
    const env = join(home, '.config', 'vigia', 'repairer.env');
    writeFileSync(env, 'VIGIA_REPAIRER_KEY=lo-que-sea\n', { mode: 0o600 });
    install(home);
    install(home);
    expect(readFileSync(env, 'utf8')).toBe('VIGIA_REPAIRER_KEY=lo-que-sea\n');
    expect(statSync(env).mode & 0o777).toBe(0o600);
  });
});
