import { and, eq, gte, sql } from 'drizzle-orm';
import { appMetricMinutes, hostMetricMinutes } from '@vigia/db';
import type { Db } from '@vigia/db';
import { MetricsError } from './errors.ts';

const HOUR_S = 3600;
const DAY_S = 24 * HOUR_S;

export const RANGES = {
  '1h': { durationS: HOUR_S, bucketS: 60 },
  '24h': { durationS: DAY_S, bucketS: 300 },
  '7d': { durationS: 7 * DAY_S, bucketS: 1800 },
  '30d': { durationS: 30 * DAY_S, bucketS: 7200 },
  '1y': { durationS: 365 * DAY_S, bucketS: DAY_S },
} as const;
export type RangeName = keyof typeof RANGES;

export function parseRange(value: unknown): RangeName | null {
  return typeof value === 'string' && Object.hasOwn(RANGES, value) ? (value as RangeName) : null;
}

export interface HostPoint {
  t: string;
  cpu: number;
  mem: number;
  swap: number;
  disk: number;
  temp: number | null;
  load1: number;
  rx: number;
  tx: number;
  battery: number | null;
}
export interface AppPoint {
  t: string;
  cpu: number;
  mem: number;
}

/** Postgres drivers may return aggregates as strings, so every value goes through Number(). */
type Num = number | string;
const nullable = (v: Num | null): number | null => (v === null ? null : Number(v));

// Bucket start (UTC) in seconds since the epoch; bucketS comes from RANGES, never from the user.
const bucketStart = (minute: Parameters<typeof sql>[1], bucketS: number) =>
  sql<string>`floor(extract(epoch from ${minute}) / ${sql.raw(String(bucketS))}) * ${sql.raw(String(bucketS))}`;
const iso = (epochS: string | number): string => new Date(Number(epochS) * 1000).toISOString();

export async function queryHostHistory(db: Db, serverId: string, range: RangeName, nowMs: number): Promise<HostPoint[]> {
  const { durationS, bucketS } = RANGES[range];
  const m = hostMetricMinutes;
  const bucket = bucketStart(m.minute, bucketS);
  try {
    const rows = await db
      .select({
        t: bucket.as('bucket'),
        cpu: sql<Num>`avg(${m.cpuAvg})`,
        mem: sql<Num>`avg(${m.memUsedAvg})`,
        swap: sql<Num>`avg(${m.swapUsedAvg})`,
        disk: sql<Num>`max(${m.diskUsed})`,
        temp: sql<Num | null>`max(${m.tempMax})`,
        load1: sql<Num>`avg(${m.load1Avg})`,
        rx: sql<Num>`avg(${m.netRxBpsAvg})`,
        tx: sql<Num>`avg(${m.netTxBpsAvg})`,
        battery: sql<Num | null>`avg(${m.batteryLevel})`,
      })
      .from(m)
      .where(and(eq(m.serverId, serverId), gte(m.minute, new Date(nowMs - durationS * 1000))))
      .groupBy(sql`bucket`)
      .orderBy(sql`bucket`);
    return rows.map((r) => ({
      t: iso(r.t),
      cpu: Number(r.cpu),
      mem: Number(r.mem),
      swap: Number(r.swap),
      disk: Number(r.disk),
      temp: nullable(r.temp),
      load1: Number(r.load1),
      rx: Number(r.rx),
      tx: Number(r.tx),
      battery: nullable(r.battery),
    }));
  } catch (cause) {
    throw new MetricsError('METRICS_QUERY_FAILED', 'metrics: could not read host history', { cause });
  }
}

export async function queryAppHistory(
  db: Db,
  serverId: string,
  appName: string,
  range: RangeName,
  nowMs: number,
): Promise<AppPoint[]> {
  const { durationS, bucketS } = RANGES[range];
  const m = appMetricMinutes;
  const bucket = bucketStart(m.minute, bucketS);
  try {
    const rows = await db
      .select({ t: bucket.as('bucket'), cpu: sql<Num>`avg(${m.cpuAvg})`, mem: sql<Num>`avg(${m.memAvg})` })
      .from(m)
      .where(and(eq(m.serverId, serverId), eq(m.appName, appName), gte(m.minute, new Date(nowMs - durationS * 1000))))
      .groupBy(sql`bucket`)
      .orderBy(sql`bucket`);
    return rows.map((r) => ({ t: iso(r.t), cpu: Number(r.cpu), mem: Number(r.mem) }));
  } catch (cause) {
    throw new MetricsError('METRICS_QUERY_FAILED', 'metrics: could not read app history', { cause });
  }
}
