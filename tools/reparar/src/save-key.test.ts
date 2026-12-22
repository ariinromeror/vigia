import { readFileSync, statSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { configDir, configPath, loadConfig } from './config.ts';
import { RepairCliError } from './errors.ts';
import { saveKey, setUrl } from './save-key.ts';
import { TEST_KEY } from './test-helpers.ts';

const freshHome = () => mkdtempSync(join(tmpdir(), 'reparar-save-'));

describe('saveKey', () => {
  it('writes the key from the clipboard with folder 700 and file 600, and shows only the prefix', () => {
    const home = freshHome();
    setUrl(home, 'https://panel.example');
    const shown = saveKey(home, () => `${TEST_KEY}\n`);
    expect(shown).toBe('vgr_A1b2');
    expect(statSync(configPath(home)).mode & 0o777).toBe(0o600);
    expect(statSync(configDir(home)).mode & 0o777).toBe(0o700);
    expect(loadConfig(home)).toEqual({ url: 'https://panel.example', key: TEST_KEY });
  });

  it('refuses a clipboard that is not a key and does not touch the file', () => {
    const home = freshHome();
    setUrl(home, 'https://panel.example');
    const before = readFileSync(configPath(home), 'utf8');
    expect(() => saveKey(home, () => 'cualquier otra cosa copiada')).toThrow(RepairCliError);
    expect(readFileSync(configPath(home), 'utf8')).toBe(before);
  });

  it('never repeats the clipboard text in the error', () => {
    const home = freshHome();
    try {
      saveKey(home, () => 'vgr_secreto-que-no-es-una-llave');
    } catch (err) {
      expect(String(err)).not.toContain('secreto');
      expect((err as RepairCliError).code).toBe('REPAIR_CLI_CLIPBOARD');
    }
  });

  it('keeps the address when a new key replaces the old one', () => {
    const home = freshHome();
    setUrl(home, 'https://panel.example');
    saveKey(home, () => TEST_KEY);
    const other = `vgr_${'Zz9_-Yy8'.repeat(5)}xyz`;
    saveKey(home, () => other);
    expect(loadConfig(home)).toEqual({ url: 'https://panel.example', key: other });
  });
});

describe('setUrl', () => {
  it('accepts https and drops the trailing slash', () => {
    const home = freshHome();
    setUrl(home, 'https://panel.example/');
    expect(readFileSync(configPath(home), 'utf8')).toContain('VIGIA_URL=https://panel.example\n');
  });

  it('refuses anything that is not https', () => {
    expect(() => { setUrl(freshHome(), 'http://panel.example'); }).toThrow(RepairCliError);
    expect(() => { setUrl(freshHome(), 'no es una dirección'); }).toThrow(RepairCliError);
  });
});
