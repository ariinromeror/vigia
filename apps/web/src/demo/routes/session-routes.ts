import { refuseBadCode } from './action-code.ts';
import { noContent, ok } from './reply.ts';
import type { DemoReply, DemoRoute, DemoRouteContext } from './types.ts';

const HOUR_MS = 3_600_000;

/** The demo user, always signed in; the session lasts an hour from "now". */
export function demoSession({ state }: DemoRouteContext): DemoReply {
  return ok({
    username: 'demo',
    csrfToken: 'demo-csrf-token',
    expiresAt: new Date(state.now() + HOUR_MS).toISOString(),
  });
}

const TOTP_SECRET = 'DEMOSECRETDEMOSECRET';
const QR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>';

/** Sign-in, sign-out and the first-run wizard. The wizard is already done, but each step still answers. */
export const SESSION_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/session', handle: demoSession },
  { method: 'POST', pattern: '/api/auth/login', handle: demoSession },
  { method: 'POST', pattern: '/api/auth/logout', handle: noContent },
  { method: 'GET', pattern: '/api/setup/state', handle: () => ok({ phase: 'done' }) },
  { method: 'POST', pattern: '/api/setup/unlock', handle: noContent },
  { method: 'GET', pattern: '/api/setup/address', handle: () => ok({ address: 'vigia.example.org', tlsMode: 'tailscale' }) },
  { method: 'POST', pattern: '/api/setup/user', handle: noContent },
  { method: 'GET', pattern: '/api/setup/totp', handle: () => ok({ qrSvg: QR_SVG, secret: TOTP_SECRET }) },
  { method: 'POST', pattern: '/api/setup/totp', handle: demoSession },
  { method: 'POST', pattern: '/api/setup/finish', handle: noContent },
  {
    method: 'POST',
    pattern: '/api/sessions/close-others',
    handle: ({ body }) => refuseBadCode(body, 'SECURITY_CODE_INVALID') ?? ok({ closed: 0 }),
  },
  {
    method: 'PUT',
    pattern: '/api/settings/heartbeat',
    handle: ({ body }) => refuseBadCode(body, 'CONNECTION_CODE_INVALID') ?? noContent(),
  },
];
