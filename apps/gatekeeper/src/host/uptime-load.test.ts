import { describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { FIXTURE_PROC } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { readLoad, readUptime } from './uptime-load.ts';

describe('readLoad', () => {
  it('reads the three load averages', async () => {
    expect(await readLoad(FIXTURE_PROC)).toEqual({ load1: 0.52, load5: 0.34, load15: 0.2 });
  });

  it('throws GK_HOST_READ on garbage', async () => {
    const err = await readLoad(tmpTree({ loadavg: 'nope' })).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GatekeeperError);
    expect((err as GatekeeperError).message).toMatch(/^load: /);
  });

  it('throws GK_HOST_READ when missing', async () => {
    const err = await readLoad(tmpTree({})).catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_HOST_READ');
  });
});

describe('readUptime', () => {
  it('reads the uptime seconds', async () => {
    expect(await readUptime(FIXTURE_PROC)).toBe(12345.67);
  });

  it('throws GK_HOST_READ on garbage', async () => {
    const err = await readUptime(tmpTree({ uptime: 'x y' })).catch((e: unknown) => e);
    expect((err as GatekeeperError).message).toMatch(/^uptime: /);
  });

  it('throws GK_HOST_READ when missing', async () => {
    const err = await readUptime(tmpTree({})).catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_HOST_READ');
  });
});
