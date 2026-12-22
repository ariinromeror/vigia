import { PushSubscriptionInput } from '@vigia/shared';
import { badRequest, created, noContent, notFound, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

/** Phone notices. The demo has no push key (and no service worker), so nothing is ever really sent. */
export const PUSH_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/push/config', handle: () => ok({ publicKey: null }) },
  { method: 'GET', pattern: '/api/push/subscriptions', handle: ({ state }) => ok({ items: state.pushDevices }) },
  {
    method: 'POST',
    pattern: '/api/push/subscriptions',
    handle: ({ state, body }) => {
      const input = PushSubscriptionInput.safeParse(body);
      if (!input.success) return badRequest('PUSH_INVALID');
      const device = {
        id: crypto.randomUUID(),
        label: input.data.label,
        createdAt: new Date(state.now()).toISOString(),
        lastOkAt: null,
        lastError: null,
      };
      state.pushDevices = [...state.pushDevices, device];
      return created({ id: device.id });
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/push/subscriptions/:id',
    handle: ({ state, params }) => {
      if (!state.pushDevices.some((device) => device.id === params.id)) return notFound('PUSH_SUBSCRIPTION_NOT_FOUND');
      state.pushDevices = state.pushDevices.filter((device) => device.id !== params.id);
      return noContent();
    },
  },
  {
    method: 'POST',
    pattern: '/api/push/test',
    handle: ({ state }) =>
      state.pushDevices.length === 0 ? { status: 409, body: { error: 'PUSH_NO_DEVICES' } } : { status: 202, body: { queued: true } },
  },
];
