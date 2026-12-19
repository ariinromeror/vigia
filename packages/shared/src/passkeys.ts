import { z } from 'zod';

const B64URL = /^[A-Za-z0-9_-]+$/;
const b64 = (max: number) => z.string().regex(B64URL).max(max);

/** Six-digit code that opens a security step (adding a key). */
export const SecurityCodeInput = z.strictObject({ code: z.string().regex(/^\d{6}$/) });
export type SecurityCodeInput = z.infer<typeof SecurityCodeInput>;

const TRANSPORTS = z.array(z.string().max(32)).max(8);

/** What the browser answers when a key is created. Unknown keys are dropped. */
export const PasskeyRegistration = z.object({
  id: b64(1400),
  rawId: b64(1400),
  type: z.literal('public-key'),
  clientExtensionResults: z.record(z.string(), z.unknown()).default({}),
  response: z.object({
    clientDataJSON: b64(4096),
    attestationObject: b64(20000),
    transports: TRANSPORTS.optional(),
  }),
});
export type PasskeyRegistration = z.infer<typeof PasskeyRegistration>;

/** What the browser answers when a key signs the sign-in challenge. */
export const PasskeyAssertion = z.object({
  id: b64(1400),
  rawId: b64(1400),
  type: z.literal('public-key'),
  clientExtensionResults: z.record(z.string(), z.unknown()).default({}),
  response: z.object({
    clientDataJSON: b64(4096),
    authenticatorData: b64(4096),
    signature: b64(4096),
    userHandle: b64(4096).optional(),
  }),
});
export type PasskeyAssertion = z.infer<typeof PasskeyAssertion>;

export const PasskeyCreateInput = z.strictObject({
  label: z.string().trim().min(1).max(60),
  response: PasskeyRegistration,
});
export type PasskeyCreateInput = z.infer<typeof PasskeyCreateInput>;

export const PasskeyLoginInput = z.strictObject({ response: PasskeyAssertion });
export type PasskeyLoginInput = z.infer<typeof PasskeyLoginInput>;

export const PasskeyView = z.object({
  id: z.uuid(),
  label: z.string(),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime().nullable(),
  current: z.boolean(),
});
export type PasskeyView = z.infer<typeof PasskeyView>;

export const LoginMethods = z.object({ passkey: z.boolean() });
export type LoginMethods = z.infer<typeof LoginMethods>;
