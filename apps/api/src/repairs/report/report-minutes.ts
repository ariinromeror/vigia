import { appMetricMinutes, hostMetricMinutes } from '@vigia/db';
import type { Db } from '@vigia/db';
import { and, eq } from 'drizzle-orm';
import type { MinutePoint } from './report-types.ts';

const MINUTE_MS = 60_000;
const floorMinute = (d: Date) => new Date(Math.floor(d.getTime() / MINUTE_MS) * MINUTE_MS);

async function pointAt(db: Db, serverId: string, app: string | null, label: MinutePoint['label'], at: Date): Promise<MinutePoint> {
  const minute = floorMinute(at);
  const [h] = await db
    .select()
    .from(hostMetricMinutes)
    .where(and(eq(hostMetricMinutes.serverId, serverId), eq(hostMetricMinutes.minute, minute)));
  const [a] = app
    ? await db
        .select()
        .from(appMetricMinutes)
        .where(and(eq(appMetricMinutes.serverId, serverId), eq(appMetricMinutes.appName, app), eq(appMetricMinutes.minute, minute)))
    : [];
  return {
    label,
    minute,
    host: h ? { cpu: h.cpuAvg, mem: h.memUsedAvg, swap: h.swapUsedAvg, disk: h.diskUsed, temp: h.tempMax } : null,
    app: a ? { cpu: a.cpuAvg, mem: a.memAvg } : null,
  };
}

/** The saved minute of the first and of the last failure of a problem (one year of minutes is kept). */
export async function loadMinutes(db: Db, serverId: string, app: string | null, first: Date, last: Date): Promise<MinutePoint[]> {
  return [await pointAt(db, serverId, app, 'first', first), await pointAt(db, serverId, app, 'last', last)];
}
