import { mkdtempSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCodeState, writeCodeState, type CodeState } from './code-state.ts';

const STATE: CodeState = { version: 1, confirmed: true, lastStep: 5, failures: 2, lockedUntil: null };
const folder = () => mkdtempSync(join(tmpdir(), 'vigia-state-'));

describe('code state', () => {
  it('comes back as written, readable only by its owner, leaving no temporary file', () => {
    const dir = folder();
    const path = join(dir, 'code-state.json');
    writeCodeState(path, STATE);
    writeCodeState(path, { ...STATE, failures: 3 });
    expect(readCodeState(path)).toEqual({ ...STATE, failures: 3 });
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir)).toEqual(['code-state.json']);
  });

  it('is 0600 even over a leftover temporary file', () => {
    const path = join(folder(), 'code-state.json');
    writeFileSync(`${path}.tmp`, 'half', { mode: 0o666 });
    writeCodeState(path, STATE);
    expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  it('a state that was never written is not confirmed', () => {
    expect(readCodeState(join(folder(), 'none.json'))).toMatchObject({ confirmed: false, failures: 0 });
  });

  it('refuses a damaged or strange state by name', () => {
    const path = join(folder(), 'code-state.json');
    for (const text of ['', '{', '[]', JSON.stringify({ ...STATE, failures: -1 }), JSON.stringify({ ...STATE, extra: 1 })]) {
      writeFileSync(path, text);
      expect(() => readCodeState(path), text).toThrow('CODE_STATE_UNREADABLE');
    }
    expect(() => readCodeState(folder())).toThrow('CODE_STATE_UNREADABLE');
  });

  it('says so when the state cannot be saved', () => {
    expect(() => { writeCodeState('/nonexistent/code-state.json', STATE); }).toThrow('CODE_STATE_UNREADABLE');
  });
});
