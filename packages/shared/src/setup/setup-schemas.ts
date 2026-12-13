import { z } from 'zod';

export const SetupPhaseSchema = z.enum(['needs-code', 'open', 'finishing', 'done']);
export type SetupPhase = z.infer<typeof SetupPhaseSchema>;

export const SetupStateSchema = z.object({ phase: SetupPhaseSchema });
export type SetupState = z.infer<typeof SetupStateSchema>;

export const UnlockBodySchema = z.object({ code: z.string().min(1).max(64) });
export type UnlockBody = z.infer<typeof UnlockBodySchema>;

// Basic shape only: the API trims, lowercases and applies the exact username rule.
export const SetupUserBodySchema = z.object({
  username: z.string().trim().min(3).max(32),
  password: z.string().min(12).max(256),
});
export type SetupUserBody = z.infer<typeof SetupUserBodySchema>;

export const SetupTotpBodySchema = z.object({ code: z.string().regex(/^\d{6}$/) });
export type SetupTotpBody = z.infer<typeof SetupTotpBodySchema>;

export const SetupAddressSchema = z.object({
  address: z.string().min(1),
  tlsMode: z.enum(['tailscale', 'cloudflare']),
});
export type SetupAddress = z.infer<typeof SetupAddressSchema>;
