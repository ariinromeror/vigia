import { z } from 'zod';

export const ReasonCode = z.enum([
  'gatekeeper-silent',
  'check-down',
  'app-stopped',
  'app-unhealthy',
  'disk-critical',
  'disk-high',
  'memory-high',
  'swap-high',
  'temp-high',
  'on-battery',
  'smart-warning',
  'app-restarting',
  'internet-down',
  'problem-critical',
  'problems-open',
  'reboot-required',
  'security-updates',
  'cert-expiring',
  'domain-expiring',
  'maintenance',
]);
export type ReasonCode = z.infer<typeof ReasonCode>;

export const TrafficLightReason = z.object({
  code: ReasonCode,
  subject: z.string().optional(),
  value: z.number().optional(),
  since: z.string().optional(),
  /** ISO time a maintenance window ends (only for the maintenance reason). */
  until: z.string().optional(),
});
export type TrafficLightReason = z.infer<typeof TrafficLightReason>;

export const TrafficLight = z.object({
  level: z.enum(['green', 'yellow', 'red']),
  reasons: z.array(TrafficLightReason),
});
export type TrafficLight = z.infer<typeof TrafficLight>;
