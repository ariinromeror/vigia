import { z } from 'zod';

export const EventSource = z.enum(['container', 'journal']);
export type EventSource = z.infer<typeof EventSource>;

export const EventKind = z.enum([
  'app-error',
  'service-failed',
  'oom-kill',
  'disk-error',
  'system-error',
  'ssh-failed',
  'ssh-login',
]);
export type EventKind = z.infer<typeof EventKind>;

export const RawEvent = z.object({
  key: z.string().regex(/^[0-9a-f]{64}$/),
  at: z.iso.datetime(),
  source: EventSource,
  kind: EventKind,
  app: z.string().nullable(),
  unit: z.string().nullable(),
  message: z.string().min(1).max(4096),
  fields: z.object({
    user: z.string().optional(),
    ip: z.string().optional(),
    process: z.string().optional(),
  }),
});
export type RawEvent = z.infer<typeof RawEvent>;

export const EventsBatch = z.object({ events: z.array(RawEvent).min(1).max(100) });
export type EventsBatch = z.infer<typeof EventsBatch>;
