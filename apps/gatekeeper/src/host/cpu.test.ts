import { describe, expect, it } from 'vitest';
import { GatekeeperError } from '../errors.ts';
import { FIXTURE_PROC } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { cpuPct, readCpuSample } from './cpu.ts';

describe('readCpuSample', () => {
  it('sums the aggregate line with idle = idle + iowait', async () => {
    expect(await readCpuSample(FIXTURE_PROC)).toEqual({ idle: 850, total: 1000 });
  });

  it('does not count guest columns twice', async () => {
    const dir = tmpTree({ 'stat': 'cpu  10 10 10 70 0 0 0 0 500 500\n' });
    expect(await readCpuSample(dir)).toEqual({ idle: 70, total: 100 });
  });

  it('throws GK_HOST_READ when the file is missing', async () => {
    const err = await readCpuSample(tmpTree({})).catch((e: unknown) => e);
    expect((err as GatekeeperError).code).toBe('GK_HOST_READ');
  });

  it('throws GK_HOST_READ when the cpu line is malformed', async () => {
    const err = await readCpuSample(tmpTree({ stat: 'cpu  a b c\n' })).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GatekeeperError);
    expect((err as GatekeeperError).message).toMatch(/^cpu: /);
  });
});

describe('cpuPct', () => {
  it('cpu percentage from two samples', () => {
    expect(cpuPct({ idle: 850, total: 1000 }, { idle: 925, total: 1100 })).toBe(25);
  });

  it('returns 0 without a previous sample', () => {
    expect(cpuPct(null, { idle: 1, total: 2 })).toBe(0);
  });

  it('returns 0 when counters reset or no time passed', () => {
    expect(cpuPct({ idle: 850, total: 1000 }, { idle: 5, total: 10 })).toBe(0);
    expect(cpuPct({ idle: 850, total: 1000 }, { idle: 850, total: 1000 })).toBe(0);
  });

  it('never goes below 0', () => {
    expect(cpuPct({ idle: 100, total: 200 }, { idle: 400, total: 300 })).toBe(0);
  });
});
