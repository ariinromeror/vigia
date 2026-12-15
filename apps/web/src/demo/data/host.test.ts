import { describe, expect, it } from 'vitest';
import { demoHostHistory, demoHostStatus, demoTrafficLight, HOST_RANGES } from './host.ts';

const NOWS = [Date.UTC(2026, 11, 14, 10, 7, 13), Date.UTC(2031, 2, 3, 23, 59, 59)];

describe('demo host data', () => {
  it('host history always ends at now', () => {
    for (const now of NOWS) {
      for (const range of HOST_RANGES) {
        const { points, bucketS } = demoHostHistory(range, now);
        const last = Date.parse(points.at(-1)?.t ?? '');
        expect(last, `${range} at ${String(now)}`).toBeLessThanOrEqual(now);
        expect(now - last, `${range} at ${String(now)}`).toBeLessThanOrEqual(bucketS * 1000);
      }
    }
  });

  it('host history covers the whole range in ascending order', () => {
    const { points, bucketS } = demoHostHistory('24h', NOWS[0] ?? 0);
    expect(points).toHaveLength(288);
    expect(bucketS).toBe(300);
    const times = points.map((point) => Date.parse(point.t));
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('host status is stamped with now and nothing is hidden behind null', () => {
    const status = demoHostStatus(NOWS[0] ?? 0);
    expect(status.at).toBe(new Date(NOWS[0] ?? 0).toISOString());
    expect(status.memUsedBytes).toBeLessThan(status.memTotalBytes);
    expect(status.diskUsedBytes).toBeLessThan(status.diskTotalBytes);
  });

  it('the traffic light is green with no reasons', () => {
    expect(demoTrafficLight()).toEqual({ level: 'green', reasons: [] });
  });
});
