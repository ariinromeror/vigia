import { describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { readOptional, readRequired } from './read-file.ts';

describe('readRequired', () => {
  it('returns the file text', async () => {
    const dir = tmpTree({ 'a.txt': 'hello\n' });
    expect(await readRequired('memory', `${dir}/a.txt`)).toBe('hello\n');
  });

  it('throws GK_HOST_READ naming the part and the path', async () => {
    const dir = tmpTree({});
    const err = await readRequired('memory', `${dir}/missing`).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GatekeeperError);
    expect((err as GatekeeperError).code).toBe('GK_HOST_READ');
    expect((err as GatekeeperError).message).toBe(`memory: cannot read ${dir}/missing`);
  });
});

describe('readOptional', () => {
  it('returns null when the file is missing', async () => {
    expect(await readOptional(`${tmpTree({})}/missing`)).toBeNull();
  });

  it('returns the text when present', async () => {
    const dir = tmpTree({ 'a.txt': 'x' });
    expect(await readOptional(`${dir}/a.txt`)).toBe('x');
  });
});
