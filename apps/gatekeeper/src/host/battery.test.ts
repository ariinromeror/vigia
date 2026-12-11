import { describe, expect, it } from 'vitest';
import { FIXTURE_SYS } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { readBattery } from './battery.ts';

const ps = (name: string, files: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(files).map(([k, v]) => [`class/power_supply/${name}/${k}`, v]));

describe('readBattery', () => {
  it('battery health from energy_full_design', async () => {
    expect(await readBattery(FIXTURE_SYS)).toEqual({ levelPct: 55, pluggedIn: false, healthPct: 80 });
  });

  it('no battery returns null', async () => {
    expect(await readBattery(tmpTree({ 'class/power_supply/AC/online': '1\n' }))).toBeNull();
    expect(await readBattery(tmpTree({}))).toBeNull();
  });

  it('health from charge_* when energy_* is missing', async () => {
    const dir = tmpTree({
      ...ps('BAT0', { capacity: '90', status: 'Charging', charge_full: '3000', charge_full_design: '4000' }),
      ...ps('AC', { online: '1' }),
    });
    expect(await readBattery(dir)).toEqual({ levelPct: 90, pluggedIn: true, healthPct: 75 });
  });

  it('healthPct is null when design is 0 or missing', async () => {
    const zero = tmpTree(ps('BAT0', { capacity: '50', status: 'Full', energy_full: '10', energy_full_design: '0' }));
    expect((await readBattery(zero))?.healthPct).toBeNull();
    const none = tmpTree(ps('BAT0', { capacity: '50', status: 'Full' }));
    expect((await readBattery(none))?.healthPct).toBeNull();
  });

  it('without AC supply, pluggedIn is status != Discharging', async () => {
    const full = tmpTree(ps('BAT0', { capacity: '100', status: 'Full' }));
    expect((await readBattery(full))?.pluggedIn).toBe(true);
    const dis = tmpTree(ps('BAT0', { capacity: '100', status: 'Discharging' }));
    expect((await readBattery(dis))?.pluggedIn).toBe(false);
  });

  it('pluggedIn when any AC supply is online', async () => {
    const dir = tmpTree({
      ...ps('BAT0', { capacity: '60', status: 'Discharging' }),
      ...ps('AC0', { online: '0' }),
      ...ps('AC1', { online: '1' }),
    });
    expect((await readBattery(dir))?.pluggedIn).toBe(true);
  });

  it('uses the first BAT* and returns null when capacity is unreadable', async () => {
    const dir = tmpTree({ ...ps('BAT0', { capacity: 'x', status: 'Full' }), ...ps('BAT1', { capacity: '10', status: 'Full' }) });
    expect(await readBattery(dir)).toBeNull();
  });
});
