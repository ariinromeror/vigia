import { z } from 'zod';

export const LoginRequest = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(256),
  totp: z.string().regex(/^\d{6}$/),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

export const SessionInfo = z.object({
  username: z.string(),
  csrfToken: z.string(),
  expiresAt: z.iso.datetime(),
});
export type SessionInfo = z.infer<typeof SessionInfo>;

export const ApiError = z.object({
  error: z.enum([
    'invalid_credentials',
    'locked',
    'unauthorized',
    'csrf',
    'bad_request',
    'rate_limited',
    'not_found',
    'internal',
  ]),
  retryAfterSeconds: z.number().int().optional(),
});
export type ApiError = z.infer<typeof ApiError>;
