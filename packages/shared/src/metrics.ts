import { z } from 'zod';

const nonNegative = z.number().nonnegative();
const percent = z.number().min(0).max(100);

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
});
export type HostStatus = z.infer<typeof HostStatus>;
