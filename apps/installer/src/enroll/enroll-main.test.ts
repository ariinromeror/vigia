import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { codeAt, enrolled, NOW } from '../test-support/code-fixture.ts';
import { main } from './enroll-main.ts';

async function* chunks(...parts: string[]) {
  for (const part of parts) yield await Promise.resolve(Buffer.from(part));
}

async function run(args: string[], fx: ReturnType<typeof enrolled>, input = chunks()) {
  const written: Buffer[] = [];
  const exit = await main(args, { input, write: (data) => written.push(Buffer.from(data)), now: () => NOW }, { key: fx.keyPath, state: fx.statePath });
  return { exit, out: Buffer.concat(written), writes: written.length };
}

const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('enroll-main', () => {
  it('the image is the only thing written to stdout', async () => {
    const stdout = vi.spyOn(process.stdout, 'write');
    const log = vi.spyOn(console, 'log');
    const { exit, out, writes } = await run(['new'], enrolled());
    expect(exit).toBe(0);
    expect(writes).toBe(1);
    expect(out.subarray(0, 8)).toEqual(PNG_START);
    expect(out.subarray(-8, -4).toString()).toBe('IEND');
    expect(stdout).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it('confirm takes the code from the input and answers one word', async () => {
    const fx = enrolled();
    await run(['new'], fx);
    const { secret } = JSON.parse(readFileSync(`${fx.keyPath}.new`, 'utf8')) as { secret: string };
    expect((await run(['status'], fx)).out.toString()).toBe('PENDING\n');
    expect((await run(['confirm'], fx, chunks('12', '34\n'))).out.toString()).toBe('WRONG\n');
    expect((await run(['confirm'], fx, chunks(`${codeAt(secret, NOW)}\n`))).out.toString()).toBe('CONFIRMED\n');
    expect((await run(['status'], fx)).out.toString()).toBe('ENROLLED\n');
  });

  it('discard removes the new key and says so', async () => {
    const fx = enrolled();
    await run(['new'], fx);
    expect((await run(['discard'], fx)).out.toString()).toBe('DISCARDED\n');
    expect(existsSync(`${fx.keyPath}.new`)).toBe(false);
  });

  it('stops reading an endless input', async () => {
    let pulled = 0;
    async function* endless() {
      for (;;) {
        pulled += 1;
        yield await Promise.resolve(Buffer.alloc(32, '1'));
      }
    }
    const fx = enrolled();
    await run(['new'], fx);
    expect((await run(['confirm'], fx, endless())).out.toString()).toBe('WRONG\n');
    expect(pulled).toBeLessThan(4);
  });

  it('an unknown order writes nothing and fails by name', async () => {
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    for (const args of [[], ['show'], ['new', 'extra']]) {
      const { exit, out } = await run(args, enrolled());
      expect([exit, out.length]).toEqual([2, 0]);
    }
    expect(stderr).toHaveBeenCalledWith('ENROLL_USAGE: enroll-main.ts new|confirm|discard|status\n');
  });

  it('a failure is named without repeating anything', async () => {
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const fx = enrolled();
    rmSync(fx.keyPath);
    writeFileSync(fx.statePath, '{broken');
    writeFileSync(fx.keyPath, 'x');
    const { exit, out } = await run(['status'], fx);
    expect([exit, out.length]).toEqual([1, 0]);
    expect(stderr.mock.calls).toEqual([['ENROLL_FAILED: CODE_STATE_UNREADABLE\n']]);
  });

  it('runs as a program of its own', () => {
    const program = fileURLToPath(new URL('./enroll-main.ts', import.meta.url));
    expect(execFileSync(process.execPath, [program, 'status'], { encoding: 'utf8' })).toBe('NONE\n');
  });
});

/** Every file of this package that an entry loads, following its relative imports. */
function loadedBy(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  for (const match of readFileSync(entry, 'utf8').matchAll(/(?:from\s+|import\s*\(?\s*)'(\.[^']+)'/g)) {
    loadedBy(resolve(dirname(entry), match[1] ?? ''), seen);
  }
  return seen;
}

describe('the socket entry', () => {
  it('the socket entry never loads the enrolment', () => {
    const files = [...loadedBy(fileURLToPath(new URL('../main.ts', import.meta.url)))];
    expect(files.some((file) => file.endsWith('/code/check-code.ts'))).toBe(true);
    expect(files.filter((file) => file.includes('/enroll/'))).toEqual([]);
  });
});
