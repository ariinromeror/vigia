import type { HostStatus, TrafficLight } from '@vigia/shared';
import { DAY_MS, GB, isoAt } from './time.ts';
import { wave } from './wave.ts';

/** The periods of the Servidor screen, with the points a bucket holds (same table as the API). */
const RANGES = {
  '1h': { durationS: 3600, bucketS: 60 },
  '24h': { durationS: 86_400, bucketS: 300 },
  '7d': { durationS: 7 * 86_400, bucketS: 1800 },
  '30d': { durationS: 30 * 86_400, bucketS: 7200 },
  '1y': { durationS: 365 * 86_400, bucketS: 86_400 },
} as const;
export const HOST_RANGES = ['1h', '24h', '7d', '30d', '1y'] as const;
export type DemoHostRange = (typeof HOST_RANGES)[number];

export interface DemoHostPoint {
  t: string;
  cpu: number;
  mem: number;
  swap: number;
  disk: number;
  temp: number;
  load1: number;
  rx: number;
  tx: number;
  battery: null;
}

export interface DemoHostHistory {
  range: DemoHostRange;
  bucketS: number;
  points: DemoHostPoint[];
}

/** The server as the Inicio and Servidor screens first see it. */
export function demoHostStatus(now: number): HostStatus {
  return {
    at: isoAt(now),
    cpuPct: 14,
    memUsedBytes: 2.9 * GB,
    memTotalBytes: 3.8 * GB,
    swapUsedBytes: 0,
    swapTotalBytes: 0,
    diskUsedBytes: 60 * GB,
    diskTotalBytes: 153 * GB,
    load1: 0.4,
    load5: 0.3,
    load15: 0.2,
    netRxBps: 2048,
    netTxBps: 1024,
    uptimeS: 21 * (DAY_MS / 1000),
    tempC: 52,
    battery: null,
    smart: null,
    facts: null,
  };
}

/** One point per bucket; the last bucket starts at most one bucket before `now`, so charts never look old.
 * Each curve moves around the reading of `demoHostStatus` and ends exactly on it. */
export function demoHostHistory(range: DemoHostRange, now: number): DemoHostHistory {
  const { durationS, bucketS } = RANGES[range];
  const count = durationS / bucketS;
  const lastStartMs = Math.floor(now / 1000 / bucketS) * bucketS * 1000;
  const current = demoHostStatus(now);
  const points = Array.from({ length: count }, (_, index) => {
    const position = index / (count - 1);
    return {
      t: isoAt(lastStartMs - (count - 1 - index) * bucketS * 1000),
      cpu: current.cpuPct + 3 * wave(position, 0.4),
      mem: current.memUsedBytes + 0.2 * GB * wave(position, 1.9),
      swap: 0,
      disk: current.diskUsedBytes,
      temp: 52 + 2 * wave(position, 0.9),
      load1: current.load1 + 0.1 * wave(position, 0.4),
      rx: current.netRxBps + 500 * wave(position, 3.1),
      tx: current.netTxBps + 250 * wave(position, 2.6),
      battery: null,
    };
  });
  return { range, bucketS, points };
}

/** Green with no reasons, or yellow with "N unresolved problems" like the real light. */
export const demoTrafficLight = (openProblems = 0): TrafficLight =>
  openProblems === 0
    ? { level: 'green', reasons: [] }
    : { level: 'yellow', reasons: [{ code: 'problems-open', value: openProblems }] };
