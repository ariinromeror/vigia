import { describe, expect, it } from 'vitest';
import { FIXTURE_SMART } from '../test/paths.ts';
import { tmpTree } from '../test/tmp-tree.ts';
import { readSmart } from './smart.ts';

const T = 1796983200;
const now = new Date((T + 60) * 1000);
const doc = (extra: Record<string, unknown>, timeT = T): string =>
  JSON.stringify({ local_time: { time_t: timeT }, smart_status: { passed: true }, ...extra });
const file = (text: string): string => `${tmpTree({ 'smart.json': text })}/smart.json`;

describe('readSmart', () => {
  it('reads the fixture (nvme)', async () => {
    expect(await readSmart(FIXTURE_SMART, now)).toEqual({
      ok: true,
      wearPct: 7,
      reallocatedSectors: null,
      tempC: 38,
      checkedAt: '2026-12-11T10:00:00.000Z',
    });
  });

  it('smart older than 3 h returns null', async () => {
    expect(await readSmart(FIXTURE_SMART, new Date((T + 3 * 3600 + 1) * 1000))).toBeNull();
  });

  it('exactly 3 h is still valid', async () => {
    expect(await readSmart(FIXTURE_SMART, new Date((T + 3 * 3600) * 1000))).not.toBeNull();
  });

  it('returns null when the file does not exist', async () => {
    expect(await readSmart(`${tmpTree({})}/none.json`, now)).toBeNull();
  });

  it.each([
    ['invalid JSON', 'not json'],
    ['JSON that is not an object', '[1]'],
    ['missing smart_status.passed', JSON.stringify({ local_time: { time_t: T } })],
    ['missing local_time', JSON.stringify({ smart_status: { passed: true } })],
  ])('returns null for %s', async (_n, text) => {
    expect(await readSmart(file(text), now)).toBeNull();
  });

  it('ok is false when the drive reports failure', async () => {
    const text = JSON.stringify({ local_time: { time_t: T }, smart_status: { passed: false } });
    expect((await readSmart(file(text), now))?.ok).toBe(false);
  });

  it('wear from endurance_used when no nvme log; ata reallocated sectors', async () => {
    const text = doc({
      endurance_used: { current_percent: 12 },
      ata_smart_attributes: { table: [{ id: 9, raw: { value: 1 } }, { id: 5, raw: { value: 3 } }] },
    });
    const smart = await readSmart(file(text), now);
    expect(smart?.wearPct).toBe(12);
    expect(smart?.reallocatedSectors).toBe(3);
    expect(smart?.tempC).toBeNull();
  });

  it('nvme percentage_used wins over endurance_used', async () => {
    const text = doc({ nvme_smart_health_information_log: { percentage_used: 4 }, endurance_used: { current_percent: 12 } });
    expect((await readSmart(file(text), now))?.wearPct).toBe(4);
  });

  it('ignores malformed attribute tables', async () => {
    const text = doc({ ata_smart_attributes: { table: [null, { id: 5 }, 'x'] } });
    expect((await readSmart(file(text), now))?.reallocatedSectors).toBeNull();
  });
});
