import type { BlockList } from 'node:net';
import type { Db } from '@vigia/db';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { safeAudit } from '../../audit/audit-request.ts';
import type { AuditDeps } from '../../audit/audit-request.ts';
import { createFailureWindow } from '../../auth/failure-window.ts';
import type { FailureWindow } from '../../auth/failure-window.ts';
import { authenticateRepairerKey } from './key-store.ts';
import { isRepairerRequest } from './is-repairer-request.ts';
import { isPrivateClient } from './private-network.ts';

declare module 'fastify' {
  interface FastifyRequest {
    repairer: { keyId: string; prefix: string } | null;
  }
}

const WINDOW_MIN = 10;
const LIMIT = 20;
const LOCK_MS = 15 * 60_000;
const BEARER = /^Bearer (\S+)$/;

export interface KeyHookDeps {
  db: Db;
  serverId: string;
  networks: BlockList;
  clock: () => number;
}

/**
 * The door for Claude. Under /api/repairer/ only: the client must be inside the private network, the address
 * must not be locked, and the Authorization header must carry the active key. Nothing else opens it.
 * 20 wrong keys in 10 minutes lock the address for 15 minutes (in memory, like the code lock).
 */
export function registerRepairerKeyHook(app: FastifyInstance, deps: KeyHookDeps): void {
  const audit: AuditDeps = { db: deps.db, serverId: deps.serverId, now: deps.clock, log: app.log };
  const windows = new Map<string, FailureWindow>();
  const lockedUntil = new Map<string, number>();
  app.decorateRequest('repairer', null);

  const denied = (reason: 'network' | 'key') =>
    safeAudit(audit, { actor: 'unknown', device: null, event: 'repairer.denied', target: null, detail: { reason }, result: 'rejected' });

  const wrongKey = async (ip: string, reply: FastifyReply) => {
    const now = deps.clock();
    let window = windows.get(ip);
    if (!window) {
      window = createFailureWindow(WINDOW_MIN);
      windows.set(ip, window);
    }
    if (window.record(now) >= LIMIT) {
      lockedUntil.set(ip, now + LOCK_MS);
      windows.delete(ip);
    }
    await denied('key');
    return reply.code(401).send({ error: 'REPAIRER_KEY_INVALID' });
  };

  app.addHook('onRequest', async (request, reply) => {
    if (!isRepairerRequest(request)) return;
    if (!isPrivateClient(request.ip, deps.networks)) {
      await denied('network');
      return reply.code(403).send({ error: 'REPAIRER_NETWORK' });
    }
    if ((lockedUntil.get(request.ip) ?? 0) > deps.clock()) {
      return reply.code(429).send({ error: 'REPAIRER_LOCKED' });
    }
    const raw = BEARER.exec(request.headers.authorization ?? '')?.[1];
    const found = raw ? await authenticateRepairerKey(deps.db, deps.serverId, raw, new Date(deps.clock())) : null;
    if (!found) return wrongKey(request.ip, reply);
    request.repairer = found;
  });
}
