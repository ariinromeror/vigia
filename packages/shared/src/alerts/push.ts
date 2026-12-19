import { z } from 'zod';
import { AlertRuleIdSchema } from './rules.ts';

export const PushSubscriptionInput = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  label: z.string().max(60),
  lang: z.enum(['es', 'en']),
});
export type PushSubscriptionInput = z.infer<typeof PushSubscriptionInput>;

export const PushPayload = z.object({
  title: z.string().max(60),
  body: z.string().max(200),
  url: z.string().regex(/^\/[^/]|^\/$/),
  tag: z.string().max(100),
  /** Real open problems at send time; the app icon shows it. Missing means leave the icon alone. */
  badge: z.number().int().nonnegative().optional(),
});
export type PushPayload = z.infer<typeof PushPayload>;

export const MaintenanceInput = z.object({
  scope: z.string().min(1).max(100),
  minutes: z.union([z.literal(30), z.literal(60), z.literal(120), z.literal(240)]),
});
export type MaintenanceInput = z.infer<typeof MaintenanceInput>;

export const MaintenanceWindow = z.object({
  id: z.string(),
  scope: z.string(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  endedAt: z.iso.datetime().nullable(),
});
export type MaintenanceWindow = z.infer<typeof MaintenanceWindow>;

export const NotifySettings = z.object({
  enabled: z.boolean(),
  heartbeat: z.object({ lastOkAt: z.iso.datetime().nullable(), lastError: z.string().nullable() }),
});
export type NotifySettings = z.infer<typeof NotifySettings>;

export const AlertRuleConfig = z.object({
  id: AlertRuleIdSchema,
  enabled: z.boolean(),
  params: z.record(z.string(), z.number()),
});
export type AlertRuleConfig = z.infer<typeof AlertRuleConfig>;

export const AlertRulesUpdate = z.object({ rules: z.array(AlertRuleConfig) });
export type AlertRulesUpdate = z.infer<typeof AlertRulesUpdate>;

/** What a producer hands to raiseAlert; the text is written later from phrases.ts. */
export const AlertInput = z.object({
  rule: AlertRuleIdSchema,
  subject: z.string().nullable(),
  app: z.string().nullable(),
  vars: z.record(z.string(), z.union([z.string(), z.number()])),
  url: z.string(),
});
export type AlertInput = z.infer<typeof AlertInput>;
