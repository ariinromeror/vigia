import { deleteConnection, listConnections, readConnectionKey, upsertConnection } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { CodeLock } from '../actions/code-lock.ts';
import type { AuditDeps } from '../audit/audit-request.ts';
import { requireSession } from '../auth/require-session.ts';
import type { Config } from '../config.ts';
import { auditConnection, notifyConnection } from './audit-connection.ts';
import { confirmCode } from './confirm-code.ts';
import { ConnectionError } from './connection-errors.ts';
import { DeleteBodySchema, ProviderSchema, SaveBodySchema, isKeyShapeValid } from './connection-schemas.ts';
import type { Provider } from './connection-schemas.ts';
import { toConnectionJson } from './connection-view.ts';
import { ProbeError } from './test-connection.ts';
import type { ConnectionProbe } from './test-connection.ts';

export interface ConnectionsDeps {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
  lock: CodeLock;
  probe: ConnectionProbe;
}

/** 6 requests a minute per session, same shape as the app actions. */
const RATE_LIMIT = {
  max: 6,
  timeWindow: '1 minute',
  hook: 'preHandler',
  keyGenerator: (request: { session?: { tokenHash: string } | null; ip: string }) =>
    request.session?.tokenHash ?? request.ip,
} as const;

type Params = { provider: string };

function parseProvider(request: FastifyRequest): Provider | undefined {
  const parsed = ProviderSchema.safeParse((request.params as Params).provider);
  return parsed.success ? parsed.data : undefined;
}

/** Settings > Connections: where the AI keys live. The key goes in, only its last 4 come out. */
export function registerConnectionsRoutes(app: FastifyInstance, deps: ConnectionsDeps): void {
  const { db, serverId, config } = deps;
  const masterKey = config.masterKey;
  const audit: AuditDeps = { db, serverId, now: deps.clock, log: app.log };
  const confirm = { ...audit, masterKey, lock: deps.lock };
  const guard = { preHandler: requireSession, config: { rateLimit: RATE_LIMIT } };

  const refuse = (reply: FastifyReply, err: unknown) => {
    if (err instanceof ConnectionError) return reply.code(err.status).send({ error: err.code });
    throw err;
  };
  const bad = (reply: FastifyReply) => reply.code(400).send({ error: 'bad_request' });

  app.get('/api/settings/connections', { preHandler: requireSession }, async () =>
    (await listConnections(db, serverId)).map(toConnectionJson),
  );

  app.put('/api/settings/connections/:provider', guard, async (request, reply) => {
    const provider = parseProvider(request);
    const body = SaveBodySchema.safeParse(request.body);
    if (!provider || !body.success || !request.session) return bad(reply);
    const { key, code } = body.data;
    if (!isKeyShapeValid(provider, key)) return reply.code(400).send({ error: 'CONNECTION_KEY_INVALID' });
    try {
      await confirmCode(confirm, { session: request.session, headers: request.headers }, provider, code);
    } catch (err) {
      return refuse(reply, err);
    }
    await upsertConnection(db, serverId, provider, key, masterKey, new Date(deps.clock()));
    await auditConnection(audit, request, 'connection.saved', provider, 'ok');
    await notifyConnection(audit, {
      rule: 'action-done',
      subject: `connection:${provider}`,
      app: provider,
      vars: { user: request.session.username, action: 'save-key' },
      url: '/settings',
    });
    const saved = (await listConnections(db, serverId)).find((c) => c.provider === provider);
    return saved ? toConnectionJson(saved) : reply.code(500).send({ error: 'internal' });
  });

  app.delete('/api/settings/connections/:provider', guard, async (request, reply) => {
    const provider = parseProvider(request);
    const body = DeleteBodySchema.safeParse(request.body);
    if (!provider || !body.success || !request.session) return bad(reply);
    if (!(await listConnections(db, serverId)).some((c) => c.provider === provider)) {
      return reply.code(404).send({ error: 'CONNECTION_NOT_FOUND' });
    }
    try {
      await confirmCode(confirm, { session: request.session, headers: request.headers }, provider, body.data.code);
    } catch (err) {
      return refuse(reply, err);
    }
    await deleteConnection(db, serverId, provider);
    await auditConnection(audit, request, 'connection.removed', provider, 'ok');
    await notifyConnection(audit, {
      rule: 'action-done',
      subject: `connection:${provider}`,
      app: provider,
      vars: { user: request.session.username, action: 'remove-key' },
      url: '/settings',
    });
    return reply.code(200).send({ ok: true });
  });

  app.post('/api/settings/connections/:provider/test', guard, async (request, reply) => {
    const provider = parseProvider(request);
    if (!provider) return bad(reply);
    const key = await readConnectionKey(db, serverId, provider, masterKey);
    if (key === undefined) return reply.code(404).send({ error: 'CONNECTION_NOT_FOUND' });
    try {
      await deps.probe(provider, key);
    } catch (err) {
      const reason = err instanceof ProbeError ? err.kind : 'unreachable';
      await auditConnection(audit, request, 'connection.test', provider, 'failed', { reason });
      return reply.code(502).send({ error: 'CONNECTION_TEST_FAILED', reason });
    }
    await auditConnection(audit, request, 'connection.test', provider, 'ok');
    return { ok: true };
  });
}
