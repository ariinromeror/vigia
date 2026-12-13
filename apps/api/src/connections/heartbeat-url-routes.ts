import { deleteSetting, getSetting, setSetting } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { CodeLock } from '../actions/code-lock.ts';
import type { AuditDeps } from '../audit/audit-request.ts';
import { requireSession } from '../auth/require-session.ts';
import type { Config } from '../config.ts';
import { decrypt, encrypt } from '../security/crypto.ts';
import { auditConnection } from './audit-connection.ts';
import { confirmCode } from './confirm-code.ts';
import { ConnectionError } from './connection-errors.ts';
import { CodeSchema, DeleteBodySchema } from './connection-schemas.ts';

export interface HeartbeatUrlDeps {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
  lock: CodeLock;
}

const SETTING_KEY = 'heartbeat-url';
const TARGET = 'heartbeat';
const SaveBodySchema = z.object({ url: z.string().min(1), code: CodeSchema }).strict();

const RATE_LIMIT = {
  max: 6,
  timeWindow: '1 minute',
  hook: 'preHandler',
  keyGenerator: (request: { session?: { tokenHash: string } | null; ip: string }) =>
    request.session?.tokenHash ?? request.ip,
} as const;

function isHttpsUrl(value: string): boolean {
  if (value.length > 2048) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Host of the saved address, or null when none is saved or it cannot be read. Never the path. */
function hostOf(stored: unknown, masterKey: Buffer): string | null {
  if (typeof stored !== 'string') return null;
  try {
    return new URL(decrypt(stored, masterKey)).host;
  } catch {
    return null;
  }
}

/** Settings > outside watcher: the address goes in encrypted, only its host comes out. */
export function registerHeartbeatUrlRoutes(app: FastifyInstance, deps: HeartbeatUrlDeps): void {
  const { db, serverId } = deps;
  const masterKey = deps.config.masterKey;
  const audit: AuditDeps = { db, serverId, now: deps.clock, log: app.log };
  const confirm = { ...audit, masterKey, lock: deps.lock };
  const guard = { preHandler: requireSession, config: { rateLimit: RATE_LIMIT } };
  const refuse = (reply: FastifyReply, err: unknown) => {
    if (err instanceof ConnectionError) return reply.code(err.status).send({ error: err.code });
    throw err;
  };

  app.get('/api/settings/heartbeat', { preHandler: requireSession }, async () => {
    const host = hostOf(await getSetting(db, serverId, SETTING_KEY), masterKey);
    return { set: host !== null, host };
  });

  app.put('/api/settings/heartbeat', guard, async (request, reply) => {
    const body = SaveBodySchema.safeParse(request.body);
    if (!body.success || !request.session) return reply.code(400).send({ error: 'bad_request' });
    if (!isHttpsUrl(body.data.url)) return reply.code(400).send({ error: 'HEARTBEAT_URL_INVALID' });
    try {
      await confirmCode(confirm, { session: request.session, headers: request.headers }, TARGET, body.data.code);
    } catch (err) {
      return refuse(reply, err);
    }
    await setSetting(db, serverId, SETTING_KEY, encrypt(body.data.url, masterKey), new Date(deps.clock()));
    await auditConnection(audit, request, 'heartbeat.saved', TARGET, 'ok');
    return { set: true, host: new URL(body.data.url).host };
  });

  app.delete('/api/settings/heartbeat', guard, async (request, reply) => {
    const body = DeleteBodySchema.safeParse(request.body);
    if (!body.success || !request.session) return reply.code(400).send({ error: 'bad_request' });
    if ((await getSetting(db, serverId, SETTING_KEY)) === undefined) {
      return reply.code(404).send({ error: 'HEARTBEAT_NOT_FOUND' });
    }
    try {
      await confirmCode(confirm, { session: request.session, headers: request.headers }, TARGET, body.data.code);
    } catch (err) {
      return refuse(reply, err);
    }
    await deleteSetting(db, serverId, SETTING_KEY);
    await auditConnection(audit, request, 'heartbeat.removed', TARGET, 'ok');
    return reply.code(200).send({ ok: true });
  });
}
