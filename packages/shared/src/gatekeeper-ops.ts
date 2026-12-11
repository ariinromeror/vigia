import { z } from 'zod';

export const OpName = z.enum([
  'getHostStatus',
  'listApps',
  'getAppMetrics',
  'streamLogs',
  'restartApp',
  'stopApp',
  'startApp',
]);
export type OpName = z.infer<typeof OpName>;

export const GetHostStatusBody = z.strictObject({});
export type GetHostStatusBody = z.infer<typeof GetHostStatusBody>;
