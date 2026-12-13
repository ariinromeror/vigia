import type { FastifyInstance } from 'fastify';
import { requireSession } from '../auth/require-session.ts';
import { registerAccountRoutes } from './account-routes.ts';
import { hasWizardSession, registerSetupNetworkGuard } from './setup-guard.ts';
import type { SetupDeps } from './setup-guard.ts';
import { sendSetupError } from './setup-errors.ts';
import { registerUnlockRoute } from './unlock-route.ts';
import { loadPhase, saveSetupState } from './setup-store.ts';

/** First-time wizard: everything under /api/setup, private network only. */
export function registerSetupRoutes(app: FastifyInstance, deps: SetupDeps): void {
  const { db, serverId, config, clock } = deps;
  registerSetupNetworkGuard(app);

  app.get('/api/setup/state', async () => ({ phase: await loadPhase(db, serverId, clock()) }));

  // The address is shown to the wizard, and again at the end to the person who just made the user.
  app.get('/api/setup/address', async (request, reply) => {
    if (!request.session && !(await hasWizardSession(deps, request))) {
      return sendSetupError(reply, 'SETUP_LOCKED');
    }
    return { address: config.domain, tlsMode: config.tlsMode };
  });

  app.post('/api/setup/finish', { preHandler: requireSession }, async (_request, reply) => {
    if ((await loadPhase(db, serverId, clock())) !== 'finishing') {
      return sendSetupError(reply, 'SETUP_ALREADY_DONE');
    }
    await saveSetupState(db, serverId, { completedAt: new Date(clock()) });
    return { phase: 'done' };
  });

  registerUnlockRoute(app, deps);
  registerAccountRoutes(app, deps);
}
