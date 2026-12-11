import { describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { FIXTURE_PROC } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { readMemory } from './memory.ts';

describe('readMemory', () => {
  it('memory uses MemAvailable', async () => {
    const mem = await readMemory(FIXTURE_PROC);
    expect(mem.memTotalBytes).toBe(8_000_000 * 1024);
    expect(mem.memUsedBytes).toBe(2_000_000 * 1024);
  });

  it('computes swap used from SwapTotal - SwapFree', async () => {
    const mem = await readMemory(FIXTURE_PROC);
    expect(mem.swapTotalBytes).toBe(2_000_000 * 1024);
    expect(mem.swapUsedBytes).toBe(500_000 * 1024);
  });

  it('throws GK_HOST_READ when the file is missing', async () => {
    const err = await readMemory(tmpTree({})).catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_HOST_READ');
  });

  it('throws GK_HOST_READ when MemAvailable is missing', async () => {
    const dir = tmpTree({ meminfo: 'MemTotal: 100 kB\nSwapTotal: 0 kB\nSwapFree: 0 kB\n' });
    const err = await readMemory(dir).catch((e: unknown) => e);
    expect((err as GatekeeperError).message).toMatch(/^memory: /);
  });
});
