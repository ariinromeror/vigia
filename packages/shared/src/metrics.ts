import { z } from 'zod';
import { AppCard, DEFAULT_APP_CARD } from './app-card.ts';

const nonNegative = z.number().nonnegative();
const percent = z.number().min(0).max(100);

export const HostFacts = z.object({
  at: z.iso.datetime(),
  rebootRequired: z.boolean(),
  updates: z.number().int().nonnegative(),
  securityUpdates: z.number().int().nonnegative(),
  tailscalePeers: z.array(z.object({ id: z.string(), name: z.string() })),
});
export type HostFacts = z.infer<typeof HostFacts>;

export const HostStatus = z.object({
  at: z.iso.datetime(),
  cpuPct: percent,
  memUsedBytes: nonNegative,
  memTotalBytes: nonNegative,
  swapUsedBytes: nonNegative,
  swapTotalBytes: nonNegative,
  diskUsedBytes: nonNegative,
  diskTotalBytes: nonNegative,
  load1: nonNegative,
  load5: nonNegative,
  load15: nonNegative,
  netRxBps: nonNegative,
  netTxBps: nonNegative,
  uptimeS: nonNegative,
  tempC: z.number().nullable(),
  battery: z
    .object({
      levelPct: percent,
      pluggedIn: z.boolean(),
      healthPct: nonNegative.nullable(),
    })
    .nullable(),
  smart: z
    .object({
      ok: z.boolean(),
      wearPct: z.number().nullable(),
      reallocatedSectors: z.number().nullable(),
      tempC: z.number().nullable(),
      checkedAt: z.iso.datetime(),
    })
    .nullable(),
  facts: HostFacts.nullable().default(null),
});
export type HostStatus = z.infer<typeof HostStatus>;

export const AppInfo = z.object({
  name: z.string(),
  image: z.string(),
  state: z.enum(['running', 'exited', 'restarting', 'paused', 'created', 'dead']),
  health: z.enum(['healthy', 'unhealthy', 'starting', 'none']),
  manageable: z.boolean(),
  restartCount: z.number().int().nonnegative(),
  startedAt: z.string().nullable(),
  cpuPct: z.number().nullable(),
  memBytes: z.number().nullable(),
  // A report from a gatekeeper older than the cards carries none.
  card: AppCard.default(() => ({ ...DEFAULT_APP_CARD })),
});
export type AppInfo = z.infer<typeof AppInfo>;

export const AppsSnapshot = z.object({ at: z.iso.datetime(), apps: z.array(AppInfo) });
export type AppsSnapshot = z.infer<typeof AppsSnapshot>;

export const LogLine = z.object({ at: z.string(), stream: z.enum(['stdout', 'stderr']), text: z.string() });
export type LogLine = z.infer<typeof LogLine>;
