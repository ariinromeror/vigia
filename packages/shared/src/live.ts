import { z } from 'zod';
import { AppNameSchema } from './gatekeeper-ops.ts';
import { AppsSnapshot, HostStatus, LogLine } from './metrics.ts';

const LOGS_PREFIX = 'logs:';

/** A live channel: 'host', 'apps', 'traffic-light' or 'logs:<app name>'. */
export const LiveTopic = z.union([
  z.literal('host'),
  z.literal('apps'),
  z.literal('traffic-light'),
  z
    .string()
    .startsWith(LOGS_PREFIX)
    .refine((topic) => AppNameSchema.safeParse(topic.slice(LOGS_PREFIX.length)).success),
]);
export type LiveTopic = z.infer<typeof LiveTopic>;

export const LiveClientMessage = z.strictObject({
  type: z.enum(['subscribe', 'unsubscribe']),
  topic: LiveTopic,
});
export type LiveClientMessage = z.infer<typeof LiveClientMessage>;

// Placeholder shape: el Paso 8 lo completa.
export const TrafficLight = z.object({
  level: z.enum(['green', 'yellow', 'red']),
  reasonKey: z.string().nullable(),
});
export type TrafficLight = z.infer<typeof TrafficLight>;

export const LiveServerMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('host'), data: HostStatus }),
  z.object({ type: z.literal('apps'), data: AppsSnapshot }),
  z.object({ type: z.literal('traffic-light'), data: TrafficLight }),
  z.object({ type: z.literal('log'), app: z.string(), line: LogLine }),
  z.object({ type: z.literal('error'), code: z.string() }),
]);
export type LiveServerMessage = z.infer<typeof LiveServerMessage>;
