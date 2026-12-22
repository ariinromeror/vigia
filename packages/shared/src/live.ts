import { z } from 'zod';
import { AppNameSchema } from './gatekeeper-ops.ts';
import { AppsSnapshot, HostStatus, LogLine } from './metrics.ts';
import { TrafficLight } from './traffic-light/types.ts';

export { TrafficLight };

const LOGS_PREFIX = 'logs:';

/** Marks a read the panel repeats on its own. The API answers it without renewing the session. */
export const BACKGROUND_RELOAD_HEADER = 'x-vigia-background';

/** A live channel: 'host', 'apps', 'traffic-light', 'problems', 'timeline' or 'logs:<app name>'. */
export const LiveTopic = z.union([
  z.literal('host'),
  z.literal('apps'),
  z.literal('traffic-light'),
  z.literal('problems'),
  z.literal('timeline'),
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

export const LiveServerMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('host'), data: HostStatus }),
  z.object({ type: z.literal('apps'), data: AppsSnapshot }),
  z.object({ type: z.literal('traffic-light'), data: TrafficLight }),
  z.object({ type: z.literal('problems-changed') }),
  z.object({ type: z.literal('timeline-changed') }),
  z.object({ type: z.literal('log'), app: z.string(), line: LogLine }),
  z.object({ type: z.literal('error'), code: z.string() }),
]);
export type LiveServerMessage = z.infer<typeof LiveServerMessage>;
