import { sql } from 'drizzle-orm';
import { appMetricMinutes, hostMetricMinutes } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { AppsSnapshot, HostStatus } from '@vigia/shared';
import { MetricsError } from './errors.ts';

export interface MinuteAggregator {
  addHost: (status: HostStatus) => Promise<void>;
  addApps: (snapshot: AppsSnapshot) => Promise<void>;
  /** Writes the minutes still open (used when the API shuts down). */
  flush: () => Promise<void>;
}

const MINUTE_MS = 60_000;
const minuteOf = (at: string): number => Math.floor(Date.parse(at) / MINUTE_MS) * MINUTE_MS;
const avg = (sum: number, n: number): number => sum / n;
const excluded = (column: string) => sql.raw(`excluded."${column}"`);

interface HostAcc {
  minute: number;
  n: number;
  cpuSum: number;
  cpuMax: number;
  memSum: number;
  swapSum: number;
  diskLast: number;
  tempMax: number | null;
  load1Sum: number;
  rxSum: number;
  txSum: number;
  batteryLast: number | null;
}

interface AppAcc {
  n: number;
  cpuSum: number;
  memSum: number;
}

function newHostAcc(minute: number): HostAcc {
  return {
    minute, n: 0, cpuSum: 0, cpuMax: 0, memSum: 0, swapSum: 0, diskLast: 0,
    tempMax: null, load1Sum: 0, rxSum: 0, txSum: 0, batteryLast: null,
  };
}

function addToHost(a: HostAcc, s: HostStatus): void {
  a.n += 1;
  a.cpuSum += s.cpuPct;
  a.cpuMax = a.n === 1 ? s.cpuPct : Math.max(a.cpuMax, s.cpuPct);
  a.memSum += s.memUsedBytes;
  a.swapSum += s.swapUsedBytes;
  a.diskLast = s.diskUsedBytes;
  if (s.tempC !== null) a.tempMax = a.tempMax === null ? s.tempC : Math.max(a.tempMax, s.tempC);
  a.load1Sum += s.load1;
  a.rxSum += s.netRxBps;
  a.txSum += s.netTxBps;
  a.batteryLast = s.battery ? s.battery.levelPct : null;
}

/** Groups gatekeeper readings by UTC minute and stores one averaged row per minute. */
export function createMinuteAggregator(db: Db, serverId: string): MinuteAggregator {
  let host: HostAcc | null = null;
  let appsMinute: number | null = null;
  let apps = new Map<string, AppAcc>();

  async function writeHost(a: HostAcc): Promise<void> {
    const update = {
      cpuAvg: avg(a.cpuSum, a.n),
      cpuMax: a.cpuMax,
      memUsedAvg: avg(a.memSum, a.n),
      swapUsedAvg: avg(a.swapSum, a.n),
      diskUsed: a.diskLast,
      tempMax: a.tempMax,
      load1Avg: avg(a.load1Sum, a.n),
      netRxBpsAvg: avg(a.rxSum, a.n),
      netTxBpsAvg: avg(a.txSum, a.n),
      batteryLevel: a.batteryLast,
    };
    await db
      .insert(hostMetricMinutes)
      .values({ serverId, minute: new Date(a.minute), ...update })
      .onConflictDoUpdate({ target: [hostMetricMinutes.serverId, hostMetricMinutes.minute], set: update });
  }

  async function writeApps(minute: number, rows: Map<string, AppAcc>): Promise<void> {
    const values = [...rows].map(([appName, a]) => ({
      serverId,
      appName,
      minute: new Date(minute),
      cpuAvg: avg(a.cpuSum, a.n),
      memAvg: avg(a.memSum, a.n),
    }));
    if (values.length === 0) return;
    await db
      .insert(appMetricMinutes)
      .values(values)
      .onConflictDoUpdate({
        target: [appMetricMinutes.serverId, appMetricMinutes.appName, appMetricMinutes.minute],
        set: { cpuAvg: excluded('cpu_avg'), memAvg: excluded('mem_avg') },
      });
  }

  const wrap = (what: string) => (cause: unknown): never => {
    throw new MetricsError('METRICS_WRITE_FAILED', `metrics: could not write ${what} minute`, { cause });
  };

  return {
    async addHost(status) {
      const minute = minuteOf(status.at);
      if (host && minute < host.minute) return; // late reading: its minute is already written
      const closed = host && minute > host.minute ? host : null;
      if (!host || closed) host = newHostAcc(minute);
      addToHost(host, status);
      if (closed) await writeHost(closed).catch(wrap('host'));
    },
    async addApps(snapshot) {
      const minute = minuteOf(snapshot.at);
      if (appsMinute !== null && minute < appsMinute) return;
      const closed = appsMinute !== null && minute > appsMinute ? { minute: appsMinute, rows: apps } : null;
      if (appsMinute === null || closed) {
        appsMinute = minute;
        apps = new Map();
      }
      for (const app of snapshot.apps) {
        if (app.cpuPct === null || app.memBytes === null) continue;
        const acc = apps.get(app.name) ?? { n: 0, cpuSum: 0, memSum: 0 };
        acc.n += 1;
        acc.cpuSum += app.cpuPct;
        acc.memSum += app.memBytes;
        apps.set(app.name, acc);
      }
      if (closed) await writeApps(closed.minute, closed.rows).catch(wrap('apps'));
    },
    async flush() {
      const hostOpen = host;
      const appsOpen = appsMinute === null ? null : { minute: appsMinute, rows: apps };
      host = null;
      appsMinute = null;
      apps = new Map();
      const results = await Promise.allSettled([
        hostOpen ? writeHost(hostOpen) : Promise.resolve(),
        appsOpen ? writeApps(appsOpen.minute, appsOpen.rows) : Promise.resolve(),
      ]);
      const failed = results.find((r) => r.status === 'rejected');
      if (failed) wrap('open')(failed.reason);
    },
  };
}
