import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GatekeeperError } from '../errors.ts';
import { startRelay } from '../test/relay-fake.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { readImagesInUse } from './images-in-use.ts';

const codeOf = async (p: Promise<unknown>): Promise<string> => ((await p.catch((e: unknown) => e)) as GatekeeperError).code;

describe('readImagesInUse', () => {
  it('returns the references and whether the list is complete', async () => {
    const path = await startRelay('{"refs":["ghcr.io/x/vigia-api:v2","postgres:17"],"complete":true}\n');
    expect(await readImagesInUse(path)).toEqual({ refs: ['ghcr.io/x/vigia-api:v2', 'postgres:17'], complete: true });
  });

  it('keeps complete: false so the caller protects every Vigia image', async () => {
    const path = await startRelay('{"refs":[],"complete":false}\n');
    expect(await readImagesInUse(path)).toEqual({ refs: [], complete: false });
  });

  it('is GK_FREE_SPACE_UNSAFE when the socket does not exist: nothing can be deleted without it', async () => {
    expect(await codeOf(readImagesInUse(join(tmpTree({}), 'none.sock')))).toBe('GK_FREE_SPACE_UNSAFE');
  });

  it('is GK_FREE_SPACE_UNSAFE when the answer is not JSON', async () => {
    expect(await codeOf(readImagesInUse(await startRelay('oops\n')))).toBe('GK_FREE_SPACE_UNSAFE');
  });

  it('is GK_FREE_SPACE_UNSAFE when refs is not a list of strings', async () => {
    expect(await codeOf(readImagesInUse(await startRelay('{"refs":[1],"complete":true}\n')))).toBe('GK_FREE_SPACE_UNSAFE');
    expect(await codeOf(readImagesInUse(await startRelay('{"refs":[],"complete":"yes"}\n')))).toBe('GK_FREE_SPACE_UNSAFE');
    expect(await codeOf(readImagesInUse(await startRelay('{"complete":true}\n')))).toBe('GK_FREE_SPACE_UNSAFE');
  });
});
