import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { InstallerError } from '../errors.ts';
import { readProgramsConf } from './programs-conf.ts';

const OWNER = 'OWNER_LOGIN=someone\nOWNER_ID=12345\n';
const uid = process.getuid?.() ?? 0;

function confFile(text: string, mode = 0o644): string {
  const path = join(mkdtempSync(join(tmpdir(), 'vigia-conf-')), 'programs.conf');
  writeFileSync(path, text);
  chmodSync(path, mode);
  return path;
}

function codeOf(path: string, expectedUid = uid): string {
  try {
    readProgramsConf(path, expectedUid);
  } catch (error) {
    return error instanceof InstallerError ? error.code : 'OTHER';
  }
  return 'ACCEPTED';
}

describe('readProgramsConf', () => {
  it('reads the owner and gives the defaults', () => {
    expect(readProgramsConf(confFile(`# the owner\n\n${OWNER}`), uid)).toEqual({
      ownerLogin: 'someone',
      ownerId: '12345',
      memoryTotalMb: 1800,
      memoryKeepFreeMb: 400,
      diskKeepFreeGb: 10,
    });
  });

  it('reads the limits when written', () => {
    const conf = readProgramsConf(confFile(`${OWNER}MEMORY_TOTAL_MB=900\nMEMORY_KEEP_FREE_MB=200\nDISK_KEEP_FREE_GB=20\n`), uid);
    expect(conf).toMatchObject({ memoryTotalMb: 900, memoryKeepFreeMb: 200, diskKeepFreeGb: 20 });
  });

  it('an unknown key is refused', () => {
    expect(codeOf(confFile(`${OWNER}ALLOW_UNSIGNED=1\n`))).toBe('CONF_INVALID');
  });

  it('a repeated key is refused', () => {
    expect(codeOf(confFile(`${OWNER}OWNER_ID=999\n`))).toBe('CONF_INVALID');
  });

  it('an owner without its number is refused', () => {
    expect(codeOf(confFile('OWNER_LOGIN=someone\n'))).toBe('CONF_INVALID');
    expect(codeOf(confFile('OWNER_ID=12345\n'))).toBe('CONF_INVALID');
    expect(codeOf(confFile('OWNER_LOGIN=someone\nOWNER_ID=abc\n'))).toBe('CONF_INVALID');
    expect(codeOf(confFile('OWNER_LOGIN=\nOWNER_ID=1\n'))).toBe('CONF_INVALID');
  });

  it('a line or a number that makes no sense is refused', () => {
    expect(codeOf(confFile(`${OWNER}just words\n`))).toBe('CONF_INVALID');
    expect(codeOf(confFile(`${OWNER}DISK_KEEP_FREE_GB=-1\n`))).toBe('CONF_INVALID');
    expect(codeOf(confFile(`${OWNER}MEMORY_TOTAL_MB=2e9\n`))).toBe('CONF_INVALID');
  });

  it('a file others can write is refused', () => {
    expect(codeOf(confFile(OWNER, 0o664))).toBe('CONF_INVALID');
    expect(codeOf(confFile(OWNER, 0o646))).toBe('CONF_INVALID');
  });

  it('a file of another user is refused, and root is the default owner', () => {
    expect(codeOf(confFile(OWNER), uid + 1)).toBe('CONF_INVALID');
    if (uid !== 0) expect(() => readProgramsConf(confFile(OWNER))).toThrow('CONF_INVALID');
  });

  it('a missing file is refused', () => {
    expect(codeOf('/nonexistent/programs.conf')).toBe('CONF_INVALID');
  });
});
