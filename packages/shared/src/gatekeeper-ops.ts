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

export const ListAppsBody = z.strictObject({});
export type ListAppsBody = z.infer<typeof ListAppsBody>;

export const AppNameSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/);

export const GetAppMetricsBody = z.strictObject({ name: AppNameSchema });
export type GetAppMetricsBody = z.infer<typeof GetAppMetricsBody>;

export const StreamLogsBody = z.strictObject({
  name: AppNameSchema,
  tail: z.number().int().min(1).max(500).default(100),
});
export type StreamLogsBody = z.infer<typeof StreamLogsBody>;

/** Body of restartApp, stopApp and startApp. */
export const AppActionBody = z.strictObject({ name: AppNameSchema });
export type AppActionBody = z.infer<typeof AppActionBody>;
