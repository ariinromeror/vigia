import { z } from 'zod';

export const CheckKind = z.enum(['container', 'render']);
export type CheckKind = z.infer<typeof CheckKind>;

export const CheckStatus = z.enum(['up', 'asleep', 'down']);
export type CheckStatus = z.infer<typeof CheckStatus>;

export const CheckResult = z.object({
  checkId: z.uuid(),
  at: z.iso.datetime(),
  status: CheckStatus,
  httpCode: z.number().int().nullable(),
  durationMs: z.number().nonnegative().nullable(),
  errorCode: z.string().nullable(),
});
export type CheckResult = z.infer<typeof CheckResult>;

export const WebCheck = z.object({
  id: z.uuid(),
  name: z.string(),
  url: z.string(),
  kind: CheckKind,
  appName: z.string().nullable(),
  intervalS: z.number().int(),
  timeoutS: z.number().int(),
  enabled: z.boolean(),
});
export type WebCheck = z.infer<typeof WebCheck>;

/** Allowed interval range and defaults per kind (see ADR 0004). */
const RULES = {
  container: { min: 30, max: 3600, intervalS: 60, timeoutS: 10 },
  render: { min: 600, max: 86400, intervalS: 3600, timeoutS: 90 },
} as const;

const httpUrl = z.url().refine((u) => /^https?:\/\//i.test(u), 'url must be http or https');

export const WebCheckInput = z
  .object({
    name: z.string().min(1).max(40),
    url: httpUrl,
    kind: CheckKind,
    appName: z.string().min(1).optional(),
    intervalS: z.number().int().optional(),
    timeoutS: z.number().int().min(1).max(120).optional(),
  })
  .superRefine((v, ctx) => {
    const rule = RULES[v.kind];
    if (v.intervalS !== undefined && (v.intervalS < rule.min || v.intervalS > rule.max)) {
      ctx.addIssue({
        code: 'custom',
        path: ['intervalS'],
        message: `intervalS for ${v.kind} must be ${String(rule.min)}-${String(rule.max)} s`,
      });
    }
  })
  .transform((v) => ({
    ...v,
    intervalS: v.intervalS ?? RULES[v.kind].intervalS,
    timeoutS: v.timeoutS ?? RULES[v.kind].timeoutS,
  }));
export type WebCheckInput = z.infer<typeof WebCheckInput>;
