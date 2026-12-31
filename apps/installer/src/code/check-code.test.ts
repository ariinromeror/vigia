import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkTotp } from '@vigia/shared/totp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InstallerError } from '../errors.ts';
import { codeAt, CONFIRMED_STATE, enrolled, NOW, wrongCodeAt } from '../test-support/code-fixture.ts';
import { checkCode, LOCK_MS, MAX_FAILURES } from './check-code.ts';
import { readCodeState } from './code-state.ts';

vi.mock('@vigia/shared/totp', async (importOriginal) => {
  const real = await importOriginal<typeof import('@vigia/shared/totp')>();
  return { ...real, checkTotp: vi.fn(real.checkTotp) };
});

type Fixture = ReturnType<typeof enrolled>;

function attempt(fx: Fixture, code: string | undefined, now = NOW): InstallerError | 'PASSED' {
  try {
    checkCode({ code, now, keyPath: fx.keyPath, statePath: fx.statePath });
  } catch (error) {
    if (error instanceof InstallerError) return error;
    throw error;
  }
  return 'PASSED';
}

const codeOf = (result: InstallerError | 'PASSED') => (result === 'PASSED' ? result : result.code);
const good = (fx: Fixture, now = NOW) => attempt(fx, codeAt(fx.secret, now), now);
const bad = (fx: Fixture, now = NOW) => attempt(fx, wrongCodeAt(fx.secret, now), now);
const fail = (fx: Fixture, times: number) => Array.from({ length: times }, () => bad(fx));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('checkCode', () => {
  it('a good code passes once', () => {
    const fx = enrolled();
    expect(good(fx)).toBe('PASSED');
    expect(readCodeState(fx.statePath)).toMatchObject({ failures: 0, lockedUntil: null, lastStep: Math.floor(NOW / 30_000) });
  });

  it('the same code again is refused and counts', () => {
    const fx = enrolled();
    good(fx);
    expect(good(fx)).toMatchObject({ code: 'CODE_WRONG', extra: { triesLeft: MAX_FAILURES - 1 } });
    expect(readCodeState(fx.statePath).failures).toBe(1);
  });

  it('a missing code counts as a failure', () => {
    const fx = enrolled();
    expect(codeOf(attempt(fx, undefined))).toBe('CODE_WRONG');
    expect(readCodeState(fx.statePath).failures).toBe(1);
  });

  it('a code from two steps ago is refused', () => {
    const fx = enrolled();
    expect(codeOf(attempt(fx, codeAt(fx.secret, NOW - 60_000)))).toBe('CODE_WRONG');
  });

  it('a good code clears the earlier failures', () => {
    const fx = enrolled();
    fail(fx, 4);
    expect(good(fx)).toBe('PASSED');
    expect(readCodeState(fx.statePath)).toMatchObject({ failures: 0, lockedUntil: null });
  });

  it('the fifth failure locks for 15 minutes and says so in the journal', () => {
    const fx = enrolled();
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const results = fail(fx, MAX_FAILURES);
    expect(results.map(codeOf)).toEqual(['CODE_WRONG', 'CODE_WRONG', 'CODE_WRONG', 'CODE_WRONG', 'CODE_LOCKED']);
    expect(results[4]).toMatchObject({ extra: { lockedUntil: new Date(NOW + LOCK_MS).toISOString() } });
    expect(stderr.mock.calls).toEqual([['<3>INSTALLER_CODE_LOCKED\n']]);
  });

  it('a good code does not open a lock', () => {
    const fx = enrolled();
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    fail(fx, MAX_FAILURES);
    expect(codeOf(good(fx, NOW + LOCK_MS - 1))).toBe('CODE_LOCKED');
  });

  it('after the lock the count starts again', () => {
    const fx = enrolled();
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    fail(fx, MAX_FAILURES);
    expect(bad(fx, NOW + LOCK_MS)).toMatchObject({ code: 'CODE_WRONG', extra: { triesLeft: 4 } });
    expect(good(fx, NOW + LOCK_MS)).toBe('PASSED');
  });

  it('the lock is still there with a new process', () => {
    const fx = enrolled();
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    fail(fx, MAX_FAILURES);
    const script = `
      import { checkCode } from ${JSON.stringify(fileURLToPath(new URL('./check-code.ts', import.meta.url)))};
      try { checkCode(${JSON.stringify({ code: codeAt(fx.secret, NOW), now: NOW, keyPath: fx.keyPath, statePath: fx.statePath })}); console.log('PASSED'); }
      catch (error) { console.log(error.code); }
    `;
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
    expect(output).toBe('CODE_LOCKED\n');
  });

  it('the failure is written before comparing', () => {
    const fx = enrolled({ ...CONFIRMED_STATE, failures: 4 });
    let onDisk: unknown;
    vi.mocked(checkTotp).mockImplementationOnce(() => {
      onDisk = readCodeState(fx.statePath);
      throw new Error('the container was killed');
    });
    expect(() => attempt(fx, '123456')).toThrow('killed');
    expect(onDisk).toMatchObject({ failures: 5, lockedUntil: NOW + LOCK_MS });
    expect(codeOf(good(fx))).toBe('CODE_LOCKED');
  });

  it('a used code stays used when the clock goes back', () => {
    const fx = enrolled();
    const earlier = NOW - 5 * 60_000;
    good(fx, earlier);
    good(fx, NOW);
    expect(codeOf(good(fx, earlier))).toBe('CODE_WRONG');
    expect(codeOf(good(fx, NOW))).toBe('CODE_WRONG');
  });

  it('an unreadable state refuses everything', () => {
    const fx = enrolled();
    writeFileSync(fx.statePath, '{broken');
    expect(codeOf(good(fx))).toBe('CODE_STATE_UNREADABLE');
  });

  it('a key that is not confirmed does not count', () => {
    const fx = enrolled({ ...CONFIRMED_STATE, confirmed: false });
    expect(codeOf(good(fx))).toBe('CODE_NOT_ENROLLED');
    rmSync(fx.statePath);
    expect(codeOf(good(fx))).toBe('CODE_NOT_ENROLLED');
  });

  it('without a key, or with one too short to be a key, nothing passes', () => {
    const fx = enrolled();
    for (const content of ['', 'AAAA', 'not a key at all, really']) {
      writeFileSync(fx.keyPath, content);
      expect(codeOf(attempt(fx, '123456')), content).toBe('CODE_NOT_ENROLLED');
    }
    rmSync(fx.keyPath);
    expect(codeOf(attempt(fx, '123456'))).toBe('CODE_NOT_ENROLLED');
  });

  it('a key that cannot be read is refused by name', () => {
    const fx = enrolled();
    rmSync(fx.keyPath);
    expect(codeOf(attempt({ ...fx, keyPath: fx.dir }, '123456'))).toBe('CODE_STATE_UNREADABLE');
  });
});
