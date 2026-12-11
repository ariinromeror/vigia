import { describe, expect, it } from 'vitest';
import { HostStatus } from './metrics.ts';

const valid = {
  at: '2026-12-11T10:00:00.000Z',
  cpuPct: 25,
  memUsedBytes: 1,
  memTotalBytes: 2,
  swapUsedBytes: 0,
  swapTotalBytes: 0,
  diskUsedBytes: 1,
  diskTotalBytes: 2,
  load1: 0.1,
  load5: 0.2,
  load15: 0.3,
  netRxBps: 0,
  netTxBps: 0,
  uptimeS: 100,
  tempC: null,
  battery: null,
  smart: null,
};

describe('HostStatus', () => {
  it('accepts a status without optional readings', () => {
    expect(HostStatus.safeParse(valid).success).toBe(true);
  });

  it('accepts battery and smart readings, healthPct above 100', () => {
    const full = {
      ...valid,
      tempC: 41.5,
      battery: { levelPct: 80, pluggedIn: true, healthPct: 104 },
      smart: {
        ok: true,
        wearPct: null,
        reallocatedSectors: 0,
        tempC: 30,
        checkedAt: '2026-12-11T09:00:00.000Z',
      },
    };
    expect(HostStatus.safeParse(full).success).toBe(true);
  });

  it.each([
    ['cpuPct above 100', { cpuPct: 100.1 }],
    ['negative cpuPct', { cpuPct: -1 }],
    ['negative bytes', { memUsedBytes: -1 }],
    ['negative rate', { netRxBps: -1 }],
    ['negative load', { load1: -0.1 }],
    ['negative uptime', { uptimeS: -1 }],
    ['non ISO at', { at: 'yesterday' }],
    ['battery level above 100', { battery: { levelPct: 101, pluggedIn: true, healthPct: null } }],
    [
      'non ISO smart checkedAt',
      { smart: { ok: true, wearPct: null, reallocatedSectors: null, tempC: null, checkedAt: 'x' } },
    ],
  ])('rejects %s', (_name, patch) => {
    expect(HostStatus.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});
