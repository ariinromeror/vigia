import { raiseAlert } from '@vigia/db';
import type { AuditEntry, AuditEvent } from '@vigia/shared';
import type { FastifyRequest } from 'fastify';
import { auditFrom, safeAudit } from '../audit/audit-request.ts';
import type { AuditDeps } from '../audit/audit-request.ts';

type Who = Pick<FastifyRequest, 'session' | 'headers'>;

/** One audit line about a connection. Only the provider name is recorded, never the key. */
export function auditConnection(
  deps: AuditDeps,
  who: Who,
  event: AuditEvent,
  provider: string,
  result: AuditEntry['result'],
  detail: AuditEntry['detail'] = {},
): Promise<void> {
  return safeAudit(deps, { ...auditFrom(who), event, target: provider, result, detail });
}

/** Push alert through the rules that already exist; a failure is logged, never thrown. */
export async function notifyConnection(
  deps: AuditDeps,
  input: Parameters<typeof raiseAlert>[2],
): Promise<void> {
  try {
    await raiseAlert(deps.db, deps.serverId, input, new Date(deps.now()));
  } catch (err) {
    deps.log.error({ err }, 'connections: alert failed');
  }
}
