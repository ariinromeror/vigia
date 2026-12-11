import { describe, expect, it } from 'vitest';
import { FIXTURE_SYS } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { readTemperature } from './thermal.ts';

describe('readTemperature', () => {
  it('temperature prefers coretemp', async () => {
    expect(await readTemperature(FIXTURE_SYS)).toBe(52);
  });

  it('falls back to the hottest thermal zone', async () => {
    const dir = tmpTree({
      'class/hwmon/hwmon0/name': 'acpitz\n',
      'class/hwmon/hwmon0/temp1_input': '90000\n',
      'class/thermal/thermal_zone0/temp': '41000\n',
      'class/thermal/thermal_zone1/temp': '47500\n',
    });
    expect(await readTemperature(dir)).toBe(47.5);
  });

  it('returns null when nothing is available', async () => {
    expect(await readTemperature(tmpTree({}))).toBeNull();
  });

  it('one unreadable input does not hide the others', async () => {
    const dir = tmpTree({
      'class/hwmon/hwmon0/name': 'coretemp\n',
      'class/hwmon/hwmon0/temp1_input': 'garbage\n',
      'class/hwmon/hwmon0/temp2_input': '44000\n',
    });
    expect(await readTemperature(dir)).toBe(44);
  });

  it('falls back to thermal zones when coretemp has no readable input', async () => {
    const dir = tmpTree({
      'class/hwmon/hwmon0/name': 'coretemp\n',
      'class/hwmon/hwmon0/temp1_input': 'garbage\n',
      'class/thermal/thermal_zone0/temp': '30000\n',
    });
    expect(await readTemperature(dir)).toBe(30);
  });
});
