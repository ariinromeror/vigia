import { AppAction } from '@vigia/shared';
import { demoApps } from '../data/apps.ts';
import { refuseBadCode } from './action-code.ts';
import { asRecord, badRequest, notFound, ok } from './reply.ts';
import type { DemoRoute } from './types.ts';

/** Restart, stop or start an app. The code is checked first, as on the real server; nothing really restarts. */
export const ACTIONS_ROUTES: DemoRoute[] = [
  {
    method: 'POST',
    pattern: '/api/apps/:name/actions',
    handle: ({ state, params, body }) => {
      const refused = refuseBadCode(body, 'ACTION_CODE_INVALID');
      if (refused) return refused;
      const action = AppAction.safeParse(asRecord(body).action);
      if (!action.success) return badRequest('ACTION_INVALID');
      const app = demoApps(state.now()).apps.find((item) => item.name === params.name);
      if (!app) return notFound('ACTION_APP_NOT_FOUND');
      if (!app.manageable) return { status: 403, body: { error: 'ACTION_NOT_ALLOWED' } };
      return ok({ app: app.name, action: action.data, ok: true });
    },
  },
];
