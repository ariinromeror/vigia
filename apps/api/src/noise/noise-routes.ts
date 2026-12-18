import { noiseRules } from '@vigia/db';
import type { Db } from '@vigia/db';
import { NoiseApproveInput } from '@vigia/shared';
import type { AuditEvent } from '@vigia/shared';
import { inArray } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { CodeLock } from '../actions/code-lock.ts';
import { auditRequest } from '../audit/audit-request.ts';
import type { AuditDeps } from '../audit/audit-request.ts';
import { requireSession } from '../auth/require-session.ts';
import type { Config } from '../config.ts';
import type { ChangeTopic } from '../live/change-hub.ts';
import { confirmNoiseCode } from './confirm-noise-code.ts';
import { NoiseError } from './noise-errors.ts';
import { approveRules, listRules, rejectRule, removeRule } from './noise-store.ts';

export interface NoiseRoutesDeps {
  db: Db;
  serverId: string;
  config: Config;
  clock: () => number;
  lock: CodeLock;
  onChanged?: ((topic: ChangeTopic) => void) | undefined;
}

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Settings > Noise rules: what proposes, approves (with one code) and removes the rules that quiet errors. */
export function registerNoiseRoutes(app: FastifyInstance, deps: NoiseRoutesDeps): void {
  const { db, serverId } = deps;
  const audit: AuditDeps = { db, serverId, now: deps.clock, log: app.log };
  const confirm = { ...audit, masterKey: deps.config.masterKey, lock: deps.lock };
  const guard = { preHandler: requireSession };

  const refuse = (reply: FastifyReply, err: unknown): FastifyReply => {
    if (err instanceof NoiseError) return reply.code(err.status).send({ error: err.code });
    throw err;
  };

  /** The app each rule names, for the audit line. */
  const subjectsOf = async (ids: readonly string[]) => {
    const rows = await db
      .select({ id: noiseRules.id, subject: noiseRules.subject })
      .from(noiseRules)
      .where(inArray(noiseRules.id, [...ids]));
    return new Map(rows.map((r) => [r.id, r.subject]));
  };

  app.get('/api/noise-rules', guard, async () => ({ items: await listRules(db, serverId) }));

  app.post('/api/noise-rules/approve', guard, async (request, reply) => {
    const body = NoiseApproveInput.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: 'NOISE_INVALID' });
    if (!request.session) return reply.code(401).send({ error: 'AUTH_REQUIRED' });
    try {
      await confirmNoiseCode(confirm, { session: request.session, headers: request.headers }, body.data.code);
      const approved = await approveRules(db, serverId, body.data.ids, new Date(deps.clock()));
      const subjects = await subjectsOf(approved);
      for (const id of approved) {
        await auditRequest(audit, request, 'noise.approved', { app: subjects.get(id) ?? '', rule: id }, id);
      }
      if (approved.length > 0) deps.onChanged?.('problems');
      return await reply.code(200).send({ approved });
    } catch (err) {
      return await refuse(reply, err);
    }
  });

  /** Reject and remove share everything but the store call, the audit name and the refresh. */
  const move = (
    event: AuditEvent,
    run: (id: string, now: Date) => Promise<void>,
    refreshes: boolean,
  ) =>
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = request.params as { id: string };
      try {
        if (!isUuid(id)) throw new NoiseError('NOISE_NOT_FOUND', `noise rule ${id} does not exist`);
        await run(id, new Date(deps.clock()));
        await auditRequest(audit, request, event, { app: (await subjectsOf([id])).get(id) ?? '', rule: id }, id);
        if (refreshes) deps.onChanged?.('problems');
        return await reply.code(204).send();
      } catch (err) {
        return await refuse(reply, err);
      }
    };

  app.post(
    '/api/noise-rules/:id/reject',
    guard,
    move('noise.rejected', (id, now) => rejectRule(db, serverId, id, now), false),
  );
  app.delete(
    '/api/noise-rules/:id',
    guard,
    move('noise.removed', (id, now) => removeRule(db, serverId, id, now), true),
  );
}
