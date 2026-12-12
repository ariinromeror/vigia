import { writeAudit } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { AuditDetail, AuditEntry, AuditEvent } from '@vigia/shared';
import type { FastifyRequest } from 'fastify';
import { deviceLabel } from '../auth/device-label.ts';

export interface AuditDeps {
  db: Db;
  serverId: string;
  now: () => number;
  log: { error: (obj: object, msg: string) => void };
}

type AuditInput = Omit<AuditEntry, 'id' | 'at' | 'kind'>;

/** Who and from which device: the session user and a short device label, never an IP. */
export function auditFrom(request: Pick<FastifyRequest, 'session' | 'headers'>): {
  actor: string;
  device: string | null;
} {
  return {
    actor: request.session?.username ?? 'unknown',
    device: deviceLabel(request.headers['user-agent']),
  };
}

/** Appends an audit line; a store failure is only logged (AUDIT_WRITE_FAILED), it never breaks the request. */
export async function safeAudit(deps: AuditDeps, input: AuditInput): Promise<void> {
  try {
    await writeAudit(deps.db, deps.serverId, input, new Date(deps.now()));
  } catch (err) {
    deps.log.error({ err }, 'audit: AUDIT_WRITE_FAILED');
  }
}

/** Audit line for a finished request: actor and device come from the request. */
export function auditRequest(
  deps: AuditDeps,
  request: Pick<FastifyRequest, 'session' | 'headers'>,
  event: AuditEvent,
  detail: AuditDetail = {},
  target: string | null = null,
): Promise<void> {
  return safeAudit(deps, { ...auditFrom(request), event, target, detail, result: 'ok' });
}
