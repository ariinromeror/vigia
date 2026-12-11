import { describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { readDisk } from './disk.ts';

describe('readDisk', () => {
  it('reads real totals from a directory', async () => {
    const disk = await readDisk(tmpTree({ 'a': 'x' }));
    expect(disk.diskTotalBytes).toBeGreaterThan(0);
    expect(disk.diskUsedBytes).toBeGreaterThanOrEqual(0);
    expect(disk.diskUsedBytes).toBeLessThanOrEqual(disk.diskTotalBytes);
  });

  it('throws GK_HOST_READ when the root does not exist', async () => {
    const err = await readDisk(`${tmpTree({})}/nope`).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GatekeeperError);
    expect((err as GatekeeperError).code).toBe('GK_HOST_READ');
    expect((err as GatekeeperError).message).toMatch(/^disk: /);
  });
});
