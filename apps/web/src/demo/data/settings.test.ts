import { describe, expect, it } from 'vitest';
import { demoMaintenance, demoNotifySettings, demoPushDevices } from './settings.ts';

describe('demo settings', () => {
  it('notifications are on and no heartbeat was ever sent', () => {
    expect(demoNotifySettings()).toEqual({
      enabled: true,
      heartbeat: { lastOkAt: null, lastError: null },
    });
  });

  it('there are no devices and no maintenance windows at the start', () => {
    expect(demoPushDevices()).toEqual({ items: [] });
    expect(demoMaintenance()).toEqual([]);
  });
});
