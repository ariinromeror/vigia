import type { FastifyInstance } from 'fastify';
import { REPAIRER_ACTOR } from '@vigia/shared';
import { safeAudit } from '../audit/audit-request.ts';
import type { AuditDeps } from '../audit/audit-request.ts';

const PER_MINUTE = 60;

/**
 * Runs before every repairer route: 60 calls a minute per key (in memory) and one `repairer.used` audit line
 * with the route and the target. The key itself is never written down; only the route pattern is.
 */
export function addRepairerUsageHook(app: FastifyInstance, audit: AuditDeps, clock: () => number): void {
  const calls = new Map<string, number[]>();
  app.addHook('preHandler', async (request, reply) => {
    if (!request.repairer) return;
    const now = clock();
    const recent = (calls.get(request.repairer.keyId) ?? []).filter((t) => t > now - 60_000);
    if (recent.length >= PER_MINUTE) {
      calls.set(request.repairer.keyId, recent);
      return reply.code(429).send({ error: 'REPAIRER_RATE_LIMITED', retryAfterSeconds: 60 });
    }
    calls.set(request.repairer.keyId, [...recent, now]);
    const params = request.params as { id?: string };
    await safeAudit(audit, {
      actor: REPAIRER_ACTOR,
      device: null,
      event: 'repairer.used',
      target: params.id ?? null,
      detail: { method: request.method, label: `${request.method} ${request.routeOptions.url ?? ''}` },
      result: 'ok',
    });
  });
}
