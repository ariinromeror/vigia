import { z } from 'zod';

export const MAX_REQUEST_BYTES = 16_384;
export const JOBS = ['install', 'update', 'rollback', 'configure', 'remove', 'restore', 'close-public'] as const;

const MAX_SETTINGS = 40;

const requestId = z.uuid();
// Optional on purpose: a missing code must reach the code check, so it counts as a failure.
const code = z.string().regex(/^\d{6}$/).optional();
const id = z.string().regex(/^[a-z][a-z0-9-]{0,30}[a-z0-9]$/);
const repository = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/);
// Only an exact digest: a tag can be moved to other content.
const delivery = z.string().regex(/^sha256:[0-9a-f]{64}$/);
const visibility = z.enum(['private', 'public']);
const settingName = z.string().regex(/^[A-Z][A-Z0-9_]{0,63}$/);
// No control characters (C0, DEL, C1 with U+0085) and no Unicode line separators.
const settingValue = z.string().max(4096).regex(/^[^\p{Cc}\u2028\u2029]*$/u);
const settings = z.record(settingName, settingValue).refine((value) => Object.keys(value).length <= MAX_SETTINGS);
const flag = z.boolean().default(false);

/** Fields of every job that needs the code. */
const signed = { requestId, code, id };

export const InstallerRequest = z.discriminatedUnion('job', [
  z.strictObject({ job: z.literal('install'), ...signed, repository, delivery, visibility, settings, externalDatabase: flag }),
  z.strictObject({ job: z.literal('update'), ...signed, delivery, databaseChangedOutside: flag }),
  z.strictObject({ job: z.literal('rollback'), ...signed, acceptDataLoss: flag }),
  z
    .strictObject({
      job: z.literal('configure'),
      ...signed,
      visibility: visibility.optional(),
      settings: settings.optional(),
      nightlyReset: z.boolean().optional(),
    })
    .refine((r) => r.visibility !== undefined || r.settings !== undefined || r.nightlyReset !== undefined),
  z.strictObject({ job: z.literal('remove'), ...signed }),
  z.strictObject({ job: z.literal('restore'), ...signed }),
  z.strictObject({ job: z.literal('close-public'), requestId }),
]);
export type InstallerRequest = z.infer<typeof InstallerRequest>;
