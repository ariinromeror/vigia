import { doublePrecision, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { servers } from './auth.ts';

const minuteCol = () => timestamp('minute', { withTimezone: true }).notNull();
const serverIdCol = () =>
  uuid('server_id')
    .notNull()
    .references(() => servers.id, { onDelete: 'cascade' });

/** One row per server and UTC minute: averages and maxima of the host readings. */
export const hostMetricMinutes = pgTable(
  'host_metric_minutes',
  {
    serverId: serverIdCol(),
    minute: minuteCol(),
    cpuAvg: doublePrecision('cpu_avg').notNull(),
    cpuMax: doublePrecision('cpu_max').notNull(),
    memUsedAvg: doublePrecision('mem_used_avg').notNull(),
    swapUsedAvg: doublePrecision('swap_used_avg').notNull(),
    diskUsed: doublePrecision('disk_used').notNull(),
    tempMax: doublePrecision('temp_max'),
    load1Avg: doublePrecision('load1_avg').notNull(),
    netRxBpsAvg: doublePrecision('net_rx_bps_avg').notNull(),
    netTxBpsAvg: doublePrecision('net_tx_bps_avg').notNull(),
    batteryLevel: doublePrecision('battery_level'),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.minute] })],
);

/** One row per server, app and UTC minute. */
export const appMetricMinutes = pgTable(
  'app_metric_minutes',
  {
    serverId: serverIdCol(),
    appName: text('app_name').notNull(),
    minute: minuteCol(),
    cpuAvg: doublePrecision('cpu_avg').notNull(),
    memAvg: doublePrecision('mem_avg').notNull(),
  },
  (t) => [primaryKey({ columns: [t.serverId, t.appName, t.minute] })],
);
