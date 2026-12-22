import { refuseBadCode } from './action-code.ts';
import { created, noContent, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const ACTIVE_ID = '7a1e0c52-3d4b-4f60-9a71-b2c3d4e5f601';

/** The key in Ajustes, in the demo: two invented keys, and creating or revoking changes nothing. */
export const REPAIRER_KEY_ROUTES: DemoRoute[] = [
  {
    method: 'GET',
    pattern: '/api/settings/repairer-keys',
    handle: ({ state }) =>
      ok({
        items: [
          {
            id: ACTIVE_ID,
            prefix: 'vgr_demo',
            createdAt: new Date(state.now() - 2 * DAY_MS).toISOString(),
            lastUsedAt: new Date(state.now() - 2 * HOUR_MS).toISOString(),
            revokedAt: null,
          },
          {
            id: '7a1e0c52-3d4b-4f60-9a71-b2c3d4e5f602',
            prefix: 'vgr_old0',
            createdAt: new Date(state.now() - 20 * DAY_MS).toISOString(),
            lastUsedAt: null,
            revokedAt: new Date(state.now() - 2 * DAY_MS).toISOString(),
          },
        ],
      }),
  },
  {
    method: 'POST',
    pattern: '/api/settings/repairer-keys',
    handle: ({ body }) =>
      refuseBadCode(body, 'ACTION_CODE_INVALID') ??
      created({ id: ACTIVE_ID, key: `vgr_demo${'0'.repeat(39)}`, prefix: 'vgr_demo' }),
  },
  { method: 'DELETE', pattern: '/api/settings/repairer-keys/:id', handle: () => noContent() },
];
