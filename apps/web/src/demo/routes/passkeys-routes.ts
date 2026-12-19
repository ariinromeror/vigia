import type { PasskeyView } from '@vigia/shared';
import { refuseBadCode } from './action-code.ts';
import { asRecord, created, noContent, notFound, ok } from './reply.ts';
import { demoSession } from './session-routes.ts';
import type { DemoRoute } from './types.ts';

const CHALLENGE = { challenge: 'demo-challenge' };

/** Face or fingerprint in the demo: the device is never asked; every answer is accepted. */
export const PASSKEYS_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/auth/methods', handle: () => ok({ passkey: true }) },
  { method: 'POST', pattern: '/api/auth/passkey/options', handle: () => ok(CHALLENGE) },
  { method: 'POST', pattern: '/api/auth/passkey/verify', handle: demoSession },
  { method: 'GET', pattern: '/api/passkeys', handle: ({ state }) => ok({ items: state.passkeys }) },
  {
    method: 'POST',
    pattern: '/api/passkeys/options',
    handle: ({ body }) => refuseBadCode(body, 'SECURITY_CODE_INVALID') ?? ok(CHALLENGE),
  },
  {
    method: 'POST',
    pattern: '/api/passkeys',
    handle: ({ state, body }) => {
      const label = asRecord(body).label;
      if (typeof label !== 'string' || label.trim() === '') {
        return { status: 400, body: { error: 'PASSKEY_INVALID' } };
      }
      const item: PasskeyView = {
        id: crypto.randomUUID(),
        label: label.trim(),
        createdAt: new Date(state.now()).toISOString(),
        lastUsedAt: null,
        current: false,
      };
      state.passkeys = [...state.passkeys, item];
      return created(item);
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/passkeys/:id',
    handle: ({ state, params }) => {
      if (!state.passkeys.some((item) => item.id === params.id))
        return notFound('PASSKEY_NOT_FOUND');
      state.passkeys = state.passkeys.filter((item) => item.id !== params.id);
      return noContent();
    },
  },
];
