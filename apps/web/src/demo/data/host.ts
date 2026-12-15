import type { HostStatus, TrafficLight } from '@vigia/shared';
import { DAY_MS, GB, isoAt } from './time.ts';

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

/** One point per bucket; the last bucket starts at most one bucket before `now`, so charts never look old. */
export function demoHostHistory(range: DemoHostRange, now: number): DemoHostHistory {
  const { durationS, bucketS } = RANGES[range];
  const count = durationS / bucketS;
  const lastStartMs = Math.floor(now / 1000 / bucketS) * bucketS * 1000;
  const points = Array.from({ length: count }, (_, index) => ({
    t: isoAt(lastStartMs - (count - 1 - index) * bucketS * 1000),
    cpu: 10 + (index % 7),
    mem: (2.5 + (index % 5) / 10) * GB,
    swap: 0,
    disk: 60 * GB,
    temp: 48 + (index % 6),
    load1: 0.2 + (index % 4) / 10,
    rx: 1500 + (index % 48) * 10,
    tx: 800 + (index % 48) * 5,
    battery: null,
  }));
  return { range, bucketS, points };
}

export const demoTrafficLight = (): TrafficLight => ({ level: 'green', reasons: [] });
