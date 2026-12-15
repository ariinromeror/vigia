import type { DemoConnection } from '../data/ai.ts';
import { refuseBadCode } from './action-code.ts';
import { asRecord, badRequest, noContent, notFound, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const PROVIDERS: DemoConnection['provider'][] = ['groq', 'claude'];
const isProvider = (value: string | undefined): value is DemoConnection['provider'] =>
  PROVIDERS.some((provider) => provider === value);

/** AI keys: the demo keeps only the last 4 characters, like the real server shows them. */
export const CONNECTIONS_ROUTES: DemoRoute[] = [
  { method: 'GET', pattern: '/api/settings/connections', handle: ({ state }) => ok(state.connections) },
  {
    method: 'PUT',
    pattern: '/api/settings/connections/:provider',
    handle: ({ state, params, body }) => {
      const { provider } = params;
      if (!isProvider(provider)) return notFound('CONNECTION_PROVIDER_UNKNOWN');
      const refused = refuseBadCode(body, 'CONNECTION_CODE_INVALID');
      if (refused) return refused;
      const { key } = asRecord(body);
      if (typeof key !== 'string' || key.trim().length < 4) return badRequest('CONNECTION_KEY_INVALID');
      const saved: DemoConnection = { provider, last4: key.trim().slice(-4), updatedAt: new Date(state.now()).toISOString() };
      const others = state.connections.filter((item) => item.provider !== provider);
      state.connections = PROVIDERS.flatMap((name) => (name === provider ? [saved] : others.filter((item) => item.provider === name)));
      return ok(saved);
    },
  },
  {
    method: 'DELETE',
    pattern: '/api/settings/connections/:provider',
    handle: ({ state, params, body }) => {
      if (!isProvider(params.provider)) return notFound('CONNECTION_PROVIDER_UNKNOWN');
      const refused = refuseBadCode(body, 'CONNECTION_CODE_INVALID');
      if (refused) return refused;
      state.connections = state.connections.filter((item) => item.provider !== params.provider);
      return noContent();
    },
  },
  {
    method: 'POST',
    pattern: '/api/settings/connections/:provider/test',
    handle: ({ params }) => (isProvider(params.provider) ? noContent() : notFound('CONNECTION_PROVIDER_UNKNOWN')),
  },
];
