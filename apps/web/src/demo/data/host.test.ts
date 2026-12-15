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

  it('history is a smooth curve, not a sawtooth, and ends at the current reading', () => {
    const now = NOWS[0] ?? 0;
    const status = demoHostStatus(now);
    for (const range of HOST_RANGES) {
      const { points } = demoHostHistory(range, now);
      const series = {
        cpu: { values: points.map((point) => point.cpu), current: status.cpuPct },
        mem: { values: points.map((point) => point.mem), current: status.memUsedBytes },
        temp: { values: points.map((point) => point.temp), current: status.tempC },
        rx: { values: points.map((point) => point.rx), current: status.netRxBps },
      };
      for (const [name, { values, current }] of Object.entries(series)) {
        const height = Math.max(...values) - Math.min(...values);
        const steps = values.slice(1).map((value, index) => Math.abs(value - (values[index] ?? 0)));
        // A jump between neighbours stays small next to the whole curve (1h has only 60 points).
        expect(Math.max(...steps), `${name} ${range}`).toBeLessThan(height / 5);
        expect(height, `${name} ${range} is not flat`).toBeGreaterThan(0);
        expect(values.at(-1), `${name} ${range}`).toBeCloseTo(current ?? 0, 5);
      }
      expect(Math.max(...points.map((point) => point.mem))).toBeLessThan(status.memTotalBytes);
      expect(Math.min(...points.map((point) => point.cpu))).toBeGreaterThan(0);
    }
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
