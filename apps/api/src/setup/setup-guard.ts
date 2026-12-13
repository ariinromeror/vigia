import type { Db } from '@vigia/db';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Config } from '../config.ts';
import { isPrivateTailnetIp } from './private-network.ts';
import { sendSetupError } from './setup-errors.ts';
import { SETUP_COOKIE, isValidSetupSession } from './setup-session.ts';
import { loadPhase } from './setup-store.ts';

export interface SetupDeps {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
}

const PREFIX = '/api/setup/';

/** Every /api/setup/* route is for the private network only, and its answers are never cached. */
export function registerSetupNetworkGuard(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    if (!request.url.startsWith(PREFIX)) return;
    if (!isPrivateTailnetIp(request.ip)) return sendSetupError(reply, 'SETUP_NOT_PRIVATE');
    void reply.header('cache-control', 'no-store');
  });
}

export function hasWizardSession(deps: SetupDeps, request: FastifyRequest): Promise<boolean> {
  return isValidSetupSession(deps.db, deps.serverId, request.cookies[SETUP_COOKIE], deps.clock());
}

/** For the wizard steps: false (and the answer already sent) when setup is over or the session is missing. */
export async function passWizardGate(
  deps: SetupDeps,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  const phase = await loadPhase(deps.db, deps.serverId, deps.clock());
  if (phase === 'done' || phase === 'finishing') {
    sendSetupError(reply, 'SETUP_ALREADY_DONE');
    return false;
  }
  if (!(await hasWizardSession(deps, request))) {
    sendSetupError(reply, 'SETUP_LOCKED');
    return false;
  }
  return true;
}
