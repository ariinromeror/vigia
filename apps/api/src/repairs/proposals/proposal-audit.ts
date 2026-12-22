import { AuditWriteError, writeAudit } from '@vigia/db';
import type { AuditEntry } from '@vigia/shared';
import { ActionError } from '../../actions/action-errors.ts';
import { safeAudit } from '../../audit/audit-request.ts';
import type { ProposalDeps } from './proposal-deps.ts';

export interface Who {
  user: string;
  device: string;
}

type Line = Pick<AuditEntry, 'event' | 'result' | 'detail'> & { target: string };

/** An audit line of the owner's decision; a store failure is only logged. */
export function auditAs(deps: ProposalDeps, who: Who, line: Line): Promise<void> {
  return safeAudit(
    { db: deps.db, serverId: deps.serverId, now: deps.now, log: deps.log },
    { actor: who.user, device: who.device, ...line },
  );
}

/** The line written before anything changes on the server: if it cannot be written, nothing runs. */
export async function auditStrict(deps: ProposalDeps, who: Who, line: Line): Promise<void> {
  try {
    await writeAudit(deps.db, deps.serverId, { actor: who.user, device: who.device, ...line }, new Date(deps.now()));
  } catch (err) {
    throw new ActionError('AUDIT_WRITE_FAILED', 'could not write the approval to the audit log', {
      cause: err instanceof AuditWriteError ? err : new AuditWriteError('audit: unknown failure', { cause: err }),
    });
  }
}
